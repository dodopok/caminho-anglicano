-- Migration: ficha de cada igreja, vinda da pesquisa (etapa 2)
-- Created: 2026-12-29
--
-- A pesquisa (layers/diretorio/data/igrejas/*.json) não escreve por cima do cadastro: fica numa coluna ao lado, com data e
-- fontes, e a junção acontece na leitura. Entre a pesquisa e o cadastro de hoje vale o mais novo; o outro só preenche o que
-- está em branco. Assim nada do que a igreja informou se perde, e apagar a ficha devolve a igreja como era.
--
-- Formato de uma ficha: {"slug", "country", "organization", "diocese", "checked_at", "data", "answers", "ids"}
--   data     no formato que o site lê: name, address, postalCode, city, region, lat, lng, links (com phone e whatsapp),
--            clergy, services, languages, features ({"children": true}), description, closed, sources (páginas lidas)
--   answers  o que a própria igreja afirma, por pergunta: {"worship": {"value": [["solemn"], []], "sources": ["https://..."]}}
--   ids      códigos em outras bases: {"overture": "..."}
-- Igreja que o banco ainda não tem entra com origin = 'research', se a ficha trouxer nome, ponto no mapa e jurisdição.

ALTER TABLE directory.churches
  ADD COLUMN research JSONB,                                -- a ficha (só a parte "data")
  ADD COLUMN researched_at DATE;                            -- quando as fontes foram lidas

CREATE FUNCTION directory.load_churches(payload JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  r RECORD;
  a RECORD;
  v_church UUID;
  v_country directory.places;
  v_place UUID;
  v_organization UUID;
  v_answer UUID;
  created INT := 0;
  matched INT := 0;
  skipped TEXT[] := '{}';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('directory.load_churches'));
  PERFORM set_config('directory.actor', 'load_churches', true);

  FOR r IN SELECT * FROM jsonb_to_recordset(payload) x (slug TEXT, country TEXT, organization TEXT, diocese TEXT, checked_at DATE,
    data JSONB, answers JSONB, ids JSONB)
  LOOP
    v_church := coalesce((SELECT c.id FROM directory.churches c WHERE c.slug = r.slug),
      (SELECT d.church_id FROM directory.church_redirects d WHERE d.slug = r.slug));
    SELECT o.id INTO v_organization FROM directory.organizations o WHERE o.slug = r.organization;

    IF v_church IS NULL OR EXISTS (SELECT 1 FROM directory.churches c WHERE c.id = v_church AND c.origin = 'research') THEN
      SELECT * INTO v_country FROM directory.places p WHERE p.kind = 'country' AND p.code = r.country;
      IF v_country.id IS NULL OR v_organization IS NULL OR NOT r.data ?& ARRAY['name', 'lat', 'lng'] THEN
        skipped := skipped || r.slug;
        CONTINUE;
      END IF;
      v_place := NULL;
      IF directory.slugify(r.data ->> 'city') <> '' THEN
        INSERT INTO directory.places (kind, parent_id, slug, names, timezone)
        SELECT 'city', coalesce(g.id, v_country.id), directory.slugify(r.data ->> 'city'), jsonb_build_object('pt', r.data ->> 'city'),
          coalesce(g.timezone, v_country.timezone)
        FROM (SELECT 1) one LEFT JOIN directory.places g ON g.kind = 'region' AND g.parent_id = v_country.id AND g.code = r.data ->> 'region'
        ON CONFLICT DO NOTHING;
        SELECT p.id INTO v_place FROM directory.places p
        LEFT JOIN directory.places g ON g.kind = 'region' AND g.parent_id = v_country.id AND g.code = r.data ->> 'region'
        WHERE p.kind = 'city' AND p.parent_id = coalesce(g.id, v_country.id) AND p.slug = directory.slugify(r.data ->> 'city');
      END IF;
      IF v_church IS NULL THEN
        INSERT INTO directory.churches (slug, name, country_id, latitude, longitude, timezone, origin)
        VALUES (r.slug, r.data ->> 'name', v_country.id, (r.data ->> 'lat')::DOUBLE PRECISION, (r.data ->> 'lng')::DOUBLE PRECISION, v_country.timezone, 'research')
        RETURNING id INTO v_church;
        created := created + 1;
      END IF;
      UPDATE directory.churches c SET name = r.data ->> 'name', place_id = v_place, address = r.data ->> 'address',
        postal_code = r.data ->> 'postalCode', latitude = (r.data ->> 'lat')::DOUBLE PRECISION, longitude = (r.data ->> 'lng')::DOUBLE PRECISION,
        approximate = coalesce((r.data ->> 'approximate')::BOOLEAN, false),
        status = CASE WHEN (r.data ->> 'closed')::BOOLEAN THEN 'closed' ELSE 'open' END
      WHERE c.id = v_church;
      -- Quem mudou de jurisdição guarda a ligação antiga, com data de fim
      UPDATE directory.church_links l SET ended = current_date
      WHERE l.church_id = v_church AND l.kind = 'jurisdiction' AND l.ended IS NULL AND l.organization_id <> v_organization;
      INSERT INTO directory.church_links (church_id, organization_id, kind)
      SELECT v_church, v_organization, 'jurisdiction'
      WHERE NOT EXISTS (SELECT 1 FROM directory.church_links l WHERE l.church_id = v_church AND l.kind = 'jurisdiction' AND l.ended IS NULL);
    ELSE
      matched := matched + 1;
    END IF;

    UPDATE directory.churches c SET research = r.data, researched_at = r.checked_at
    WHERE c.id = v_church AND (c.research, c.researched_at) IS DISTINCT FROM (r.data, r.checked_at);

    SELECT o.id INTO v_organization FROM directory.organizations o WHERE o.slug = r.diocese AND o.kind IN ('diocese', 'missionary_district');
    IF v_organization IS NOT NULL THEN
      UPDATE directory.church_links l SET ended = current_date
      WHERE l.church_id = v_church AND l.kind = 'diocese' AND l.ended IS NULL AND l.organization_id <> v_organization;
      INSERT INTO directory.church_links (church_id, organization_id, kind)
      SELECT v_church, v_organization, 'diocese'
      WHERE NOT EXISTS (SELECT 1 FROM directory.church_links l WHERE l.church_id = v_church AND l.kind = 'diocese' AND l.ended IS NULL);
    END IF;

    -- Resposta que mudou é aposentada, não apagada: fica o histórico, e a nova volta para revisão
    UPDATE directory.answers w SET status = 'retired'
    WHERE w.church_id = v_church AND w.origin = 'research' AND w.status <> 'retired'
      AND (nullif(r.answers -> w.question_id -> 'value', 'null') IS DISTINCT FROM w.value
        OR (SELECT coalesce(jsonb_agg(s.url ORDER BY s.url), '[]') FROM directory.citations t JOIN directory.sources s ON s.id = t.source_id WHERE t.answer_id = w.id)
          IS DISTINCT FROM (SELECT coalesce(jsonb_agg(u.url ORDER BY u.url), '[]') FROM jsonb_array_elements_text(r.answers -> w.question_id -> 'sources') u (url)));
    FOR a IN SELECT e.key, e.value FROM jsonb_each(coalesce(r.answers, '{}')) e
      WHERE EXISTS (SELECT 1 FROM directory.questions q WHERE q.id = e.key)
        AND NOT EXISTS (SELECT 1 FROM directory.answers w WHERE w.church_id = v_church AND w.question_id = e.key AND w.status <> 'retired')
    LOOP
      INSERT INTO directory.answers (question_id, church_id, value, note, origin, checked_at)
      VALUES (a.key, v_church, nullif(a.value -> 'value', 'null'), a.value -> 'note', 'research', r.checked_at) RETURNING id INTO v_answer;
      INSERT INTO directory.sources (url, kind) SELECT DISTINCT u.url, 'web' FROM jsonb_array_elements_text(a.value -> 'sources') u (url)
      ON CONFLICT (url) WHERE network_id IS NULL DO NOTHING;
      INSERT INTO directory.citations (source_id, answer_id)
      SELECT s.id, v_answer FROM (SELECT DISTINCT u.url FROM jsonb_array_elements_text(a.value -> 'sources') u (url)) u
      JOIN directory.sources s ON s.url = u.url AND s.network_id IS NULL;
    END LOOP;

    INSERT INTO directory.external_ids (system, external_id, church_id)
    SELECT i.key, i.value, v_church FROM jsonb_each_text(coalesce(r.ids, '{}')) i ON CONFLICT DO NOTHING;
  END LOOP;

  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('created', created, 'matched', matched, 'skipped', to_jsonb(skipped));
END $$;

CREATE FUNCTION directory.church_answers(p_church UUID, p_drafts BOOLEAN) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_object_agg(a.question_id, jsonb_strip_nulls(jsonb_build_object('value', a.value, 'note', a.note, 'status', a.status,
    'sources', (SELECT jsonb_agg(s.url) FROM directory.citations c JOIN directory.sources s ON s.id = c.source_id WHERE c.answer_id = a.id AND s.url IS NOT NULL))))
  FROM directory.answers a
  WHERE a.church_id = p_church AND (a.status = 'published' OR (p_drafts AND a.status = 'proposed'))
$$;

-- Cadastro e pesquisa numa igreja só. Vale o mais novo; o outro preenche o que falta
CREATE FUNCTION directory.merge_church(p_base JSONB, p_research JSONB, p_researched DATE, p_edited DATE) RETURNS JSONB
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN p_research IS NULL THEN p_base
    WHEN p_edited IS NULL OR p_researched >= p_edited THEN p_base || p_research
      || jsonb_strip_nulls(jsonb_build_object('links', nullif(coalesce(p_base -> 'links', '{}') || coalesce(p_research -> 'links', '{}'), '{}')))
    ELSE p_research || p_base
      || jsonb_strip_nulls(jsonb_build_object('links', nullif(coalesce(p_research -> 'links', '{}') || coalesce(p_base -> 'links', '{}'), '{}')))
  END
$$;

-- A mesma função de antes, agora com a ficha e as respostas de cada igreja, e a diocese pelo endereço
CREATE OR REPLACE FUNCTION public.directory_country(p_code TEXT, p_drafts BOOLEAN DEFAULT false) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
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
    'churches', (SELECT coalesce(jsonb_agg(directory.merge_church(jsonb_strip_nulls(jsonb_build_object(
        'name', n.name, 'city', p.names ->> 'pt', 'region', r.code,
        'address', nullif(n.address, ''), 'postalCode', nullif(n.postal_code, ''), 'lat', n.latitude, 'lng', n.longitude,
        'approximate', nullif(n.approximate, false), 'description', n.description, 'clergy', nullif(to_jsonb(n.clergy), '[]'),
        'links', nullif(n.links, '{}'), 'languages', nullif(to_jsonb(n.languages), '[]'), 'closed', nullif(n.status <> 'open', false),
        'services', (SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object('day', s.weekday, 'time', to_char(s.starts_at, 'HH24:MI'),
          'label', s.label, 'weeks', to_jsonb(s.weeks), 'kind', nullif(s.kind, 'service'), 'language', s.language))
          ORDER BY s.weekday, s.starts_at, s.position)
          FROM directory.services s WHERE s.church_id = n.id)
      )), n.research, n.researched_at, coalesce(n.legacy_updated_at, n.checked_at)::DATE) || jsonb_strip_nulls(jsonb_build_object(
        'id', n.id, 'number', n.number, 'slug', n.slug,
        'organization', (SELECT o.slug FROM directory.church_links l JOIN directory.organizations o ON o.id = l.organization_id
          WHERE l.church_id = n.id AND l.kind = 'jurisdiction' AND l.ended IS NULL),
        'diocese', (SELECT o.slug FROM directory.church_links l JOIN directory.organizations o ON o.id = l.organization_id
          WHERE l.church_id = n.id AND l.kind = 'diocese' AND l.ended IS NULL),
        'answers', directory.church_answers(n.id, p_drafts),
        'checkedAt', to_char(greatest(n.checked_at, n.legacy_updated_at, n.researched_at), 'YYYY-MM-DD'),
        'fromSite', nullif(n.origin = 'site', false)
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

-- A porta da carga também recebe um lote de fichas: {"records": [...]}
CREATE OR REPLACE FUNCTION public.directory_load(p_seed JSONB) RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  SELECT CASE WHEN p_seed ? 'records' THEN directory.load_churches(p_seed -> 'records') ELSE directory.load_seed(p_seed) || directory.sync_legacy() END
$$;

-- O que falta em cada igreja, já contando com a ficha
CREATE OR REPLACE FUNCTION directory.refresh_research_tasks() RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
  WITH needed AS (
    SELECT c.id, f.field, f.reason
    FROM directory.churches c
    LEFT JOIN directory.places p ON p.id = c.place_id
    LEFT JOIN directory.places up ON up.id = p.parent_id
    CROSS JOIN LATERAL (VALUES
      ('schedule', 'missing', c.research -> 'services' IS NULL
        AND NOT EXISTS (SELECT 1 FROM directory.services s WHERE s.church_id = c.id AND s.kind IN ('service', 'activity') AND s.weekday IS NOT NULL)),
      ('diocese', 'missing', NOT EXISTS (SELECT 1 FROM directory.church_links l WHERE l.church_id = c.id AND l.kind = 'diocese' AND l.ended IS NULL)),
      ('contact', 'missing', c.links = '{}' AND c.research -> 'links' IS NULL),
      ('region', 'conflict', c.research -> 'region' IS NULL AND up.kind = 'country'
        AND EXISTS (SELECT 1 FROM directory.places r WHERE r.kind = 'region' AND r.parent_id = up.id))
    ) f (field, reason, missing)
    WHERE f.missing AND c.status = 'open'
  ), closed AS (
    UPDATE directory.research_tasks t SET status = 'done', resolved_at = now()
    WHERE t.status = 'open' AND t.church_id IS NOT NULL AND t.field IN ('schedule', 'diocese', 'contact', 'region')
      AND NOT EXISTS (SELECT 1 FROM needed n WHERE n.id = t.church_id AND n.field = t.field)
  )
  INSERT INTO directory.research_tasks (church_id, field, reason)
  SELECT id, field, reason FROM needed
  ON CONFLICT DO NOTHING
$$;

GRANT EXECUTE ON FUNCTION directory.load_churches(JSONB), directory.church_answers(UUID, BOOLEAN), directory.merge_church(JSONB, JSONB, DATE, DATE) TO service_role;
