-- Migration: carga e leitura do banco mundial de igrejas (etapa 1)
-- Created: 2026-12-29
--
-- directory.load_seed() recebe os dados de referência que moram no repositório (layers/diretorio/data): países, regiões,
-- jurisdições, dioceses, livros de oração, perguntas e respostas com fonte. Pode rodar em todo deploy: atualiza o que veio
-- do repositório e não toca no que alguém corrigiu no painel ou numa pesquisa (origin <> 'seed').
--
-- As funções public.directory_* são a única porta do site para o schema `directory`, e só a service key pode chamá-las.
-- Nenhuma devolve e-mail de contato nem o texto de um aviso.

CREATE FUNCTION directory.load_seed(payload JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  new_churches INT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('directory.load_seed'));
  PERFORM set_config('directory.actor', 'load_seed', true);

  INSERT INTO directory.places AS p (kind, code, slug, slug_en, names, timezone, coverage, data)
  SELECT 'country', c.code, c.slug, c.slug_en, c.names, c.timezone, c.coverage, coalesce(c.data, '{}')
  FROM jsonb_to_recordset(payload -> 'countries') c (code TEXT, slug TEXT, slug_en TEXT, names JSONB, timezone TEXT, coverage SMALLINT, data JSONB)
  ON CONFLICT (code) WHERE kind = 'country' DO UPDATE SET slug = excluded.slug, slug_en = excluded.slug_en, names = excluded.names,
    timezone = excluded.timezone, coverage = excluded.coverage, data = excluded.data;

  INSERT INTO directory.places AS p (kind, parent_id, code, slug, names, timezone)
  SELECT 'region', c.id, r.code, lower(r.code), r.names, coalesce(r.timezone, c.timezone)
  FROM jsonb_to_recordset(payload -> 'regions') r (country TEXT, code TEXT, names JSONB, timezone TEXT)
  JOIN directory.places c ON c.kind = 'country' AND c.code = r.country
  ON CONFLICT (kind, parent_id, slug) DO UPDATE SET code = excluded.code, names = excluded.names, timezone = excluded.timezone;

  INSERT INTO directory.questions AS q (id, position, names, options, graded)
  SELECT r.id, r.position, r.names, r.options, coalesce(r.graded, false)
  FROM jsonb_to_recordset(payload -> 'questions') r (id TEXT, position SMALLINT, names JSONB, options JSONB, graded BOOLEAN)
  ON CONFLICT (id) DO UPDATE SET position = excluded.position, names = excluded.names, options = excluded.options, graded = excluded.graded;

  INSERT INTO directory.prayer_books AS b (code, names, year, language, data)
  SELECT r.code, r.names, r.year, r.language, coalesce(r.data, '{}')
  FROM jsonb_to_recordset(payload -> 'prayer_books') r (code TEXT, names JSONB, year SMALLINT, language TEXT, data JSONB)
  ON CONFLICT (code) DO UPDATE SET names = excluded.names, year = excluded.year, language = excluded.language, data = excluded.data;

  CREATE TEMP TABLE seed_organizations ON COMMIT DROP AS
  SELECT * FROM jsonb_to_recordset(payload -> 'organizations') r (slug TEXT, network_id TEXT, legacy_slug TEXT, parent TEXT, acronym TEXT,
    names JSONB, kind TEXT, family TEXT, countries TEXT[], regions TEXT[], see TEXT, latitude DOUBLE PRECISION, longitude DOUBLE PRECISION,
    website TEXT, finder_url TEXT, descriptions JSONB, data JSONB, answers JSONB, prayer_books TEXT[]);

  INSERT INTO directory.organizations AS o (slug, network_id, legacy_jurisdiction_id, acronym, names, kind, family, country_id, see,
    latitude, longitude, website, finder_url, descriptions, listed, data)
  SELECT s.slug, s.network_id, j.id, s.acronym, s.names, s.kind, s.family, c.id, s.see, s.latitude, s.longitude,
    coalesce(s.website, j.website), s.finder_url, coalesce(s.descriptions, '{}'), true, coalesce(s.data, '{}')
  FROM pg_temp.seed_organizations s
  JOIN directory.places c ON c.kind = 'country' AND c.code = s.countries[1]
  LEFT JOIN public.jurisdictions j ON j.slug = s.legacy_slug
  ON CONFLICT (slug) DO UPDATE SET network_id = excluded.network_id, legacy_jurisdiction_id = excluded.legacy_jurisdiction_id,
    acronym = excluded.acronym, names = excluded.names, kind = excluded.kind, family = excluded.family, country_id = excluded.country_id,
    see = excluded.see, latitude = excluded.latitude, longitude = excluded.longitude, website = excluded.website,
    finder_url = excluded.finder_url, descriptions = excluded.descriptions, listed = true, data = excluded.data
  WHERE o.origin = 'seed';

  DELETE FROM directory.organization_places l USING directory.organizations o, pg_temp.seed_organizations s
  WHERE l.organization_id = o.id AND o.slug = s.slug AND o.origin = 'seed';
  INSERT INTO directory.organization_places (organization_id, place_id)
  SELECT o.id, c.id FROM pg_temp.seed_organizations s JOIN directory.organizations o ON o.slug = s.slug
  JOIN directory.places c ON c.kind = 'country' AND c.code = ANY (s.countries)
  UNION
  SELECT o.id, r.id FROM pg_temp.seed_organizations s JOIN directory.organizations o ON o.slug = s.slug
  JOIN directory.places c ON c.kind = 'country' AND c.code = s.countries[1]
  JOIN directory.places r ON r.kind = 'region' AND r.parent_id = c.id AND r.code = ANY (s.regions)
  ON CONFLICT DO NOTHING;

  INSERT INTO directory.organization_links (child_id, parent_id, kind)
  SELECT o.id, p.id, 'part_of' FROM pg_temp.seed_organizations s
  JOIN directory.organizations o ON o.slug = s.slug JOIN directory.organizations p ON p.slug = s.parent
  ON CONFLICT DO NOTHING;

  DELETE FROM directory.organization_prayer_books b USING directory.organizations o, pg_temp.seed_organizations s
  WHERE b.organization_id = o.id AND o.slug = s.slug AND o.origin = 'seed';
  INSERT INTO directory.organization_prayer_books (organization_id, prayer_book, position)
  SELECT o.id, b.code, b.n - 1 FROM pg_temp.seed_organizations s JOIN directory.organizations o ON o.slug = s.slug
  CROSS JOIN LATERAL unnest(s.prayer_books) WITH ORDINALITY b (code, n)
  ON CONFLICT DO NOTHING;

  -- Respostas: {"ordination": {"value": "all", "note": {...}, "sources": ["https://..."]}}. Sem fonte, é leitura nossa
  CREATE TEMP TABLE seed_answers ON COMMIT DROP AS
  SELECT o.id AS organization_id, a.key AS question_id, nullif(a.value -> 'value', 'null'::JSONB) AS value, a.value -> 'note' AS note,
    coalesce(a.value -> 'sources', '[]') AS sources
  FROM pg_temp.seed_organizations s JOIN directory.organizations o ON o.slug = s.slug CROSS JOIN LATERAL jsonb_each(s.answers) a;

  INSERT INTO directory.answers AS a (question_id, organization_id, value, note)
  SELECT question_id, organization_id, value, note FROM pg_temp.seed_answers
  ON CONFLICT (question_id, organization_id, church_id) WHERE status <> 'retired' DO UPDATE SET value = excluded.value, note = excluded.note,
    -- mudou no repositório: volta para revisão
    status = CASE WHEN (a.value, a.note) IS DISTINCT FROM (excluded.value, excluded.note) THEN 'proposed' ELSE a.status END
  WHERE a.origin = 'seed';

  INSERT INTO directory.sources (url, kind)
  SELECT DISTINCT u.url, 'web' FROM pg_temp.seed_answers s CROSS JOIN LATERAL jsonb_array_elements_text(s.sources) u (url)
  ON CONFLICT (url) WHERE network_id IS NULL DO NOTHING;
  DELETE FROM directory.citations c USING directory.answers a, pg_temp.seed_answers s
  WHERE c.answer_id = a.id AND a.origin = 'seed' AND a.organization_id = s.organization_id AND a.question_id = s.question_id;
  INSERT INTO directory.citations (source_id, answer_id)
  SELECT src.id, a.id FROM pg_temp.seed_answers s
  JOIN directory.answers a ON a.organization_id = s.organization_id AND a.question_id = s.question_id AND a.origin = 'seed' AND a.status <> 'retired'
  CROSS JOIN LATERAL jsonb_array_elements_text(s.sources) u (url)
  JOIN directory.sources src ON src.url = u.url AND src.network_id IS NULL;

  -- Igrejas pesquisadas fora do Brasil: entram uma vez; daí em diante vale o banco
  CREATE TEMP TABLE seed_churches ON COMMIT DROP AS
  SELECT gen_random_uuid() AS id, r.* FROM jsonb_to_recordset(payload -> 'churches') r (slug TEXT, name TEXT, country TEXT, city TEXT, address TEXT,
    postal_code TEXT, latitude DOUBLE PRECISION, longitude DOUBLE PRECISION, approximate BOOLEAN, organization TEXT, links JSONB,
    clergy TEXT[], services JSONB, checked_at TIMESTAMPTZ);
  DELETE FROM pg_temp.seed_churches s USING directory.churches c WHERE c.slug = s.slug;

  INSERT INTO directory.places (kind, parent_id, slug, names, timezone)
  SELECT DISTINCT ON (c.id, directory.slugify(s.city)) 'city', c.id, directory.slugify(s.city), jsonb_build_object('pt', s.city), c.timezone
  FROM pg_temp.seed_churches s JOIN directory.places c ON c.kind = 'country' AND c.code = s.country
  ON CONFLICT DO NOTHING;
  INSERT INTO directory.churches (id, slug, name, country_id, place_id, address, postal_code, latitude, longitude, approximate, timezone,
    clergy, links, origin, checked_at)
  SELECT s.id, s.slug, s.name, c.id, p.id, s.address, s.postal_code, s.latitude, s.longitude, coalesce(s.approximate, false), c.timezone,
    coalesce(s.clergy, '{}'), coalesce(s.links, '{}'), 'research', s.checked_at
  FROM pg_temp.seed_churches s JOIN directory.places c ON c.kind = 'country' AND c.code = s.country
  LEFT JOIN directory.places p ON p.kind = 'city' AND p.parent_id = c.id AND p.slug = directory.slugify(s.city);
  GET DIAGNOSTICS new_churches = ROW_COUNT;
  INSERT INTO directory.church_links (church_id, organization_id, kind)
  SELECT s.id, o.id, 'jurisdiction' FROM pg_temp.seed_churches s JOIN directory.organizations o ON o.slug = s.organization;
  -- [dia da semana, "HH:MM", nome, [semanas do mês]]
  INSERT INTO directory.services (church_id, position, kind, weekday, starts_at, label, weeks)
  SELECT s.id, i.n - 1, 'service', (i.item ->> 0)::SMALLINT, (i.item ->> 1)::TIME, i.item ->> 2,
    CASE WHEN jsonb_typeof(i.item -> 3) = 'array' THEN ARRAY(SELECT w::SMALLINT FROM jsonb_array_elements_text(i.item -> 3) w) END
  FROM pg_temp.seed_churches s CROSS JOIN LATERAL jsonb_array_elements(s.services) WITH ORDINALITY i (item, n);

  DROP TABLE pg_temp.seed_organizations, pg_temp.seed_answers, pg_temp.seed_churches;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('new_churches', new_churches,
    'countries', (SELECT count(*) FROM directory.places WHERE kind = 'country'),
    'organizations', (SELECT count(*) FROM directory.organizations WHERE listed AND kind NOT IN ('diocese', 'missionary_district')),
    'dioceses', (SELECT count(*) FROM directory.organizations WHERE listed AND kind IN ('diocese', 'missionary_district')),
    'answers', (SELECT count(*) FROM directory.answers WHERE status <> 'retired'));
END $$;

-- Leitura ------------------------------------------------------------------------------------------------------------

-- {"ordination": {"value": "all", "sources": ["https://..."], "note": {...}, "status": "published"}}
CREATE FUNCTION directory.answers_of(p_organization UUID, p_drafts BOOLEAN) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_object_agg(a.question_id, jsonb_strip_nulls(jsonb_build_object(
    'value', a.value, 'note', a.note, 'status', a.status,
    'sources', (SELECT jsonb_agg(s.url) FROM directory.citations c JOIN directory.sources s ON s.id = c.source_id WHERE c.answer_id = a.id AND s.url IS NOT NULL)
  ))), '{}')
  FROM directory.answers a
  WHERE a.organization_id = p_organization AND (a.status = 'published' OR (p_drafts AND a.status = 'proposed'))
$$;

CREATE FUNCTION public.directory_countries() RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names, 'coverage', c.coverage,
    'churches', nullif((SELECT count(*) FROM directory.churches n WHERE n.country_id = c.id AND n.status = 'open'), 0),
    'dioceses', nullif((SELECT count(*) FROM directory.organizations o WHERE o.country_id = c.id AND o.kind IN ('diocese', 'missionary_district') AND o.listed), 0)
  )) ORDER BY c.coverage DESC, c.names ->> 'pt'), '[]')
  FROM directory.places c WHERE c.kind = 'country'
$$;

-- Um país inteiro, para as páginas e para a busca no aparelho
CREATE FUNCTION public.directory_country(p_code TEXT, p_drafts BOOLEAN DEFAULT false) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'country', jsonb_strip_nulls(jsonb_build_object('code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names,
      'timezone', c.timezone, 'coverage', c.coverage)) || c.data,
    'regions', (SELECT coalesce(jsonb_agg(jsonb_build_object('code', r.code, 'names', r.names) ORDER BY r.names ->> 'pt'), '[]')
      FROM directory.places r WHERE r.kind = 'region' AND r.parent_id = c.id),
    'organizations', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'slug', o.slug, 'acronym', o.acronym, 'names', o.names, 'family', o.family, 'website', o.website, 'finder', o.finder_url,
        'descriptions', nullif(o.descriptions, '{}'), 'answers', directory.answers_of(o.id, p_drafts),
        'books', (SELECT jsonb_agg(b.prayer_book ORDER BY b.position) FROM directory.organization_prayer_books b WHERE b.organization_id = o.id)
      )) || o.data ORDER BY o.slug), '[]')
      FROM directory.organizations o JOIN directory.organization_places l ON l.organization_id = o.id AND l.place_id = c.id
      WHERE o.listed AND o.kind NOT IN ('diocese', 'missionary_district')),
    'dioceses', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'slug', o.slug, 'organization', p.slug, 'names', o.names, 'city', o.see, 'lat', o.latitude, 'lng', o.longitude, 'website', o.website,
        'regions', (SELECT jsonb_agg(r.code ORDER BY r.code) FROM directory.organization_places l JOIN directory.places r ON r.id = l.place_id
          WHERE l.organization_id = o.id AND r.kind = 'region'),
        'answers', nullif(directory.answers_of(o.id, p_drafts), '{}')
      )) || o.data ORDER BY o.names ->> 'pt'), '[]')
      FROM directory.organizations o
      JOIN directory.organization_links k ON k.child_id = o.id AND k.kind = 'part_of' AND k.ended IS NULL
      JOIN directory.organizations p ON p.id = k.parent_id
      WHERE o.listed AND o.kind IN ('diocese', 'missionary_district') AND o.country_id = c.id),
    'churches', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', n.id, 'number', n.number, 'slug', n.slug, 'name', n.name, 'city', p.names ->> 'pt', 'region', r.code,
        'address', nullif(n.address, ''), 'postalCode', nullif(n.postal_code, ''), 'lat', n.latitude, 'lng', n.longitude,
        'approximate', nullif(n.approximate, false), 'description', n.description, 'clergy', nullif(to_jsonb(n.clergy), '[]'),
        'links', nullif(n.links, '{}'), 'languages', nullif(to_jsonb(n.languages), '[]'), 'closed', nullif(n.status <> 'open', false),
        'organization', (SELECT o.slug FROM directory.church_links l JOIN directory.organizations o ON o.id = l.organization_id
          WHERE l.church_id = n.id AND l.kind = 'jurisdiction' AND l.ended IS NULL),
        'diocese', (SELECT o.names ->> 'pt' FROM directory.church_links l JOIN directory.organizations o ON o.id = l.organization_id
          WHERE l.church_id = n.id AND l.kind = 'diocese' AND l.ended IS NULL),
        'checkedAt', to_char(greatest(n.checked_at, n.legacy_updated_at), 'YYYY-MM-DD'),
        'fromSite', nullif(n.origin = 'site', false),
        'services', (SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('day', s.weekday, 'time', to_char(s.starts_at, 'HH24:MI'),
          'label', s.label, 'weeks', to_jsonb(s.weeks), 'kind', nullif(s.kind, 'service'))) ORDER BY s.weekday, s.starts_at, s.position)
          FROM directory.services s WHERE s.church_id = n.id)
      )) ORDER BY n.name, n.slug), '[]')
      FROM directory.churches n
      LEFT JOIN directory.places p ON p.id = n.place_id
      LEFT JOIN directory.places r ON r.id = p.parent_id AND r.kind = 'region'
      WHERE n.country_id = c.id AND n.status IN ('open', 'closed', 'moved')),
    'books', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('code', b.code, 'names', b.names, 'year', b.year, 'language', b.language)) || b.data
        ORDER BY b.code), '[]')
      FROM directory.prayer_books b
      WHERE c.data -> 'books' ? b.code OR EXISTS (SELECT 1 FROM directory.organization_prayer_books u
        JOIN directory.organization_places l ON l.organization_id = u.organization_id AND l.place_id = c.id WHERE u.prayer_book = b.code))
  )
  FROM directory.places c WHERE c.kind = 'country' AND c.code = p_code
$$;

-- Onde está uma igreja, inclusive pelo endereço antigo
CREATE FUNCTION public.directory_find(p_slug TEXT) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('slug', n.slug, 'country', c.code)
  FROM directory.churches n JOIN directory.places c ON c.id = n.country_id
  WHERE n.id = coalesce((SELECT id FROM directory.churches WHERE slug = p_slug), (SELECT church_id FROM directory.church_redirects WHERE slug = p_slug))
$$;

-- O painel de hoje ainda grava em public.churches; o site chama isto antes de ler
CREATE FUNCTION public.directory_refresh() RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  SELECT directory.sync_legacy()
$$;

CREATE FUNCTION public.directory_load(p_seed JSONB) RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  SELECT directory.load_seed(p_seed) || directory.sync_legacy()
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA directory FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA directory TO service_role;
DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY['directory_countries()', 'directory_country(TEXT, BOOLEAN)', 'directory_find(TEXT)', 'directory_refresh()', 'directory_load(JSONB)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
  END LOOP;
END $$;
