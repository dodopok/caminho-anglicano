-- Migration: país grande lido depressa, e só o que mudou depois de uma data
-- Created: 2026-12-29
--
-- A Inglaterra tem 15 mil igrejas. A leitura de antes buscava os cultos, as ligações e as respostas de uma igreja por vez, levava
-- mais de 8 segundos e era cortada pelo limite do banco. Aqui cada uma dessas partes é lida uma vez para o país inteiro.
--
-- O site publica uma cópia pronta dos países grandes (layers/diretorio/scripts/sincronizar.ts). Quando algo muda no banco,
-- directory_country_changes devolve só as igrejas que mudaram desde a cópia, e quais saíram: não é preciso ler tudo de novo.

CREATE FUNCTION directory.country_payload(p_code TEXT, p_drafts BOOLEAN, p_since TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH c AS (SELECT * FROM directory.places p WHERE p.kind = 'country' AND p.code = p_code),
  -- p_since nulo traz todas
  n AS MATERIALIZED (
    SELECT h.* FROM directory.churches h JOIN c ON c.id = h.country_id
    WHERE h.status IN ('open', 'closed', 'moved')
      AND (p_since IS NULL OR h.updated_at > p_since
        OR h.id IN (SELECT a.church_id FROM directory.answers a WHERE a.church_id IS NOT NULL AND a.updated_at > p_since))
  ),
  answered AS MATERIALIZED (
    SELECT a.* FROM directory.answers a JOIN n ON n.id = a.church_id
    WHERE a.status = 'published' OR (p_drafts AND a.status = 'proposed')
  ),
  cited AS MATERIALIZED (
    SELECT t.answer_id, jsonb_agg(s.url) AS urls
    FROM answered a JOIN directory.citations t ON t.answer_id = a.id JOIN directory.sources s ON s.id = t.source_id
    WHERE s.url IS NOT NULL GROUP BY t.answer_id
  ),
  answers AS MATERIALIZED (
    SELECT a.church_id, jsonb_object_agg(a.question_id, jsonb_strip_nulls(jsonb_build_object('value', a.value, 'note', a.note,
      'status', a.status, 'sources', u.urls))) AS list
    FROM answered a LEFT JOIN cited u ON u.answer_id = a.id GROUP BY a.church_id
  ),
  services AS MATERIALIZED (
    SELECT s.church_id, jsonb_agg(jsonb_strip_nulls(jsonb_build_object('day', s.weekday, 'time', to_char(s.starts_at, 'HH24:MI'),
      'label', s.label, 'weeks', to_jsonb(s.weeks), 'kind', nullif(s.kind, 'service'), 'language', s.language))
      ORDER BY s.weekday, s.starts_at, s.position) AS list
    FROM directory.services s JOIN n ON n.id = s.church_id GROUP BY s.church_id
  ),
  links AS MATERIALIZED (
    SELECT l.church_id, max(o.slug) FILTER (WHERE l.kind = 'jurisdiction') AS jurisdiction, max(o.slug) FILTER (WHERE l.kind = 'diocese') AS diocese
    FROM directory.church_links l JOIN n ON n.id = l.church_id JOIN directory.organizations o ON o.id = l.organization_id
    WHERE l.ended IS NULL AND l.kind IN ('jurisdiction', 'diocese') GROUP BY l.church_id
  )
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
        'services', s.list
      )), n.research, n.researched_at, coalesce(n.legacy_updated_at, n.checked_at)::DATE) || jsonb_strip_nulls(jsonb_build_object(
        'id', n.id, 'number', n.number, 'slug', n.slug, 'organization', l.jurisdiction, 'diocese', l.diocese, 'answers', a.list,
        'checkedAt', to_char(greatest(n.checked_at, n.legacy_updated_at, n.researched_at), 'YYYY-MM-DD'),
        'fromSite', nullif(n.origin = 'site', false)
      )) ORDER BY n.name, n.slug), '[]')
      FROM n
      LEFT JOIN directory.places p ON p.id = n.place_id
      LEFT JOIN directory.places r ON r.id = p.parent_id AND r.kind = 'region'
      LEFT JOIN links l ON l.church_id = n.id
      LEFT JOIN services s ON s.church_id = n.id
      LEFT JOIN answers a ON a.church_id = n.id),
    'books', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('code', b.code, 'names', b.names, 'year', b.year, 'language', b.language)) || b.data
        ORDER BY b.code), '[]')
      FROM directory.prayer_books b
      WHERE c.data -> 'books' ? b.code OR EXISTS (SELECT 1 FROM directory.organization_prayer_books u
        JOIN directory.organization_places l ON l.organization_id = u.organization_id AND l.place_id = c.id WHERE u.prayer_book = b.code))
  )
  FROM c
$$;

-- O limite geral da API é de 8 segundos; a leitura de um país inteiro pode passar disso num dia ruim do banco
CREATE OR REPLACE FUNCTION public.directory_country(p_code TEXT, p_drafts BOOLEAN DEFAULT false) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = '' SET statement_timeout = '30s' AS $$
  SELECT directory.country_payload(p_code, p_drafts, NULL)
$$;

-- O país com só as igrejas que mudaram desde p_since. "gone" traz as que saíram do ar.
CREATE FUNCTION public.directory_country_changes(p_code TEXT, p_since TIMESTAMPTZ) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT directory.country_payload(p_code, true, p_since) || jsonb_build_object('gone', (
    SELECT coalesce(jsonb_agg(h.id), '[]') FROM directory.churches h JOIN directory.places c ON c.id = h.country_id
    WHERE c.kind = 'country' AND c.code = p_code AND h.updated_at > p_since AND h.status NOT IN ('open', 'closed', 'moved')))
$$;

REVOKE ALL ON FUNCTION public.directory_country_changes(TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.directory_country_changes(TEXT, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION directory.country_payload(TEXT, BOOLEAN, TIMESTAMPTZ) TO service_role;

-- Todo país com igrejas passa a ter versão, e não só os grandes: assim qualquer um abre pela cópia do build. A conta de igrejas é
-- feita uma vez só, pelo índice, em vez de uma vez por país.
CREATE INDEX churches_open ON directory.churches (country_id) WHERE status = 'open';

CREATE OR REPLACE FUNCTION public.directory_countries() RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH n AS MATERIALIZED (SELECT h.country_id, count(*) AS total FROM directory.churches h WHERE h.status = 'open' GROUP BY h.country_id)
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names, 'coverage', c.coverage,
    'churches', n.total,
    'dioceses', nullif((SELECT count(*) FROM directory.organizations o WHERE o.country_id = c.id AND o.kind IN ('diocese', 'missionary_district') AND o.listed), 0),
    'version', CASE WHEN n.total > 0 THEN directory.country_version(c.id) END
  )) ORDER BY c.coverage DESC, c.names ->> 'pt'), '[]')
  FROM directory.places c LEFT JOIN n ON n.country_id = c.id
  WHERE c.kind = 'country'
$$;
