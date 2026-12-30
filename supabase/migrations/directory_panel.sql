-- Migration: o painel corrige o site novo
-- Created: 2026-12-30
--
-- Até aqui o painel gravava só em public.churches, que tem apenas o Brasil e perde para a pesquisa quando ela é mais nova. Agora a
-- correção fica em directory.churches.panel, no formato que o site lê, por cima do cadastro e da pesquisa, em qualquer país. A carga
-- do repositório nunca toca nessa coluna. Uma chave com null apaga o dado ("não temos"); chave ausente deixa como estava.
--
--   {"name", "address", "postalCode", "city", "region", "area", "lat", "lng", "approximate", "unplaced", "description", "clergy",
--    "services", "links": {"website": ..., "phone": null}, "languages", "books", "features", "organization", "diocese",
--    "closed", "origins", "checkedAt", "unchecked", "listedIn"}   como em Church (layers/diretorio/lib/types.ts)
--   {"hidden": true, "sameAs": "<id>"}                            fora do site; sameAs manda o endereço dela para outra igreja
--
-- Cada mudança vira uma linha em directory.panel_events, com o antes: é dela que saem o histórico e o "Desfazer".
-- As igrejas que existem em public.churches são corrigidas lá também, porque o /widget ainda lê aquela tabela.
--
-- Rodar ANTES de publicar o código que a usa. Não muda nada do que o site mostra enquanto ninguém corrigir algo.

ALTER TABLE directory.churches
  ADD COLUMN panel JSONB,
  ADD COLUMN panel_at TIMESTAMPTZ,
  ADD COLUMN legacy_panel_at TIMESTAMPTZ;                   -- updated_at que o painel deixou em public.churches

CREATE TABLE directory.panel_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('edited', 'created', 'hidden', 'restored', 'profile', 'resolved', 'dismissed')),
  church_id UUID REFERENCES directory.churches (id) ON DELETE CASCADE,
  organization_id UUID REFERENCES directory.organizations (id) ON DELETE CASCADE,
  inbox JSONB,                                              -- o aviso ou cadastro que levou a isto: {"source": "report", "id": "..."}
  changes JSONB NOT NULL DEFAULT '{}',                      -- o que foi pedido, para o histórico
  before JSONB NOT NULL DEFAULT '{}',                       -- o necessário para desfazer
  note TEXT,
  actor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  undone_at TIMESTAMPTZ
);
CREATE INDEX panel_events_church ON directory.panel_events (church_id);
CREATE INDEX panel_events_inbox ON directory.panel_events ((inbox ->> 'id'));
ALTER TABLE directory.panel_events ENABLE ROW LEVEL SECURITY;
GRANT ALL ON directory.panel_events TO service_role;

-- A correção por cima de uma ficha pronta ----------------------------------------------------------------------------

CREATE FUNCTION directory.apply_panel(p_record JSONB, p_panel JSONB) RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN p_panel IS NULL THEN p_record ELSE jsonb_strip_nulls(
    p_record || (p_panel - '{links,origins,hidden,sameAs}'::TEXT[]) || jsonb_build_object(
      'links', nullif(jsonb_strip_nulls(coalesce(p_record -> 'links', '{}') || coalesce(p_panel -> 'links', '{}')), '{}'),
      -- a página lida pela pesquisa não é a fonte do que o painel mudou
      'origins', nullif(coalesce((SELECT jsonb_object_agg(o.key, o.value) FROM jsonb_each(coalesce(p_record -> 'origins', '{}')) o
          WHERE NOT p_panel ? (CASE o.key WHEN 'place' THEN 'address' WHEN 'contact' THEN 'links' ELSE o.key END)), '{}')
        || coalesce(p_panel -> 'origins', '{}'), '{}'),
      'checkedAt', greatest(p_record ->> 'checkedAt', p_panel ->> 'checkedAt'))) END
$$;

-- Aberta, fechada ou fora do site: a decisão do painel vale contra a carga e contra a cópia do cadastro antigo
CREATE FUNCTION directory.keep_panel_status() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW.panel ->> 'hidden')::BOOLEAN THEN NEW.status := 'unknown';
  ELSIF jsonb_typeof(NEW.panel -> 'closed') = 'boolean' THEN NEW.status := CASE WHEN (NEW.panel ->> 'closed')::BOOLEAN THEN 'closed' ELSE 'open' END;
  ELSIF NEW.panel ? 'hidden' AND NEW.status = 'unknown' THEN NEW.status := 'open';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER keep_panel_status BEFORE INSERT OR UPDATE ON directory.churches FOR EACH ROW WHEN (NEW.panel IS NOT NULL)
  EXECUTE FUNCTION directory.keep_panel_status();

-- Leitura do site ----------------------------------------------------------------------------------------------------
-- A ficha de cada igreja saiu de country_payload para uma função própria, que o painel também usa: os dois veem o mesmo.

CREATE FUNCTION directory.church_records(p_ids UUID[], p_drafts BOOLEAN)
RETURNS TABLE (id UUID, name TEXT, slug TEXT, record JSONB) LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH n AS MATERIALIZED (SELECT h.* FROM directory.churches h WHERE h.id = ANY (p_ids)),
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
  SELECT n.id, n.name, n.slug, directory.apply_panel(directory.merge_church(jsonb_strip_nulls(jsonb_build_object(
        'name', n.name, 'city', p.names ->> 'pt', 'region', r.code,
        'address', nullif(n.address, ''), 'postalCode', nullif(n.postal_code, ''), 'lat', n.latitude, 'lng', n.longitude,
        'approximate', nullif(n.approximate, false), 'description', n.description, 'clergy', nullif(to_jsonb(n.clergy), '[]'),
        'links', nullif(n.links, '{}'), 'languages', nullif(to_jsonb(n.languages), '[]'), 'closed', nullif(n.status <> 'open', false),
        'services', s.list
      )), n.research, n.researched_at, coalesce(n.legacy_updated_at, n.checked_at)::DATE) || jsonb_strip_nulls(jsonb_build_object(
        'id', n.id, 'number', n.number, 'slug', n.slug, 'organization', l.jurisdiction, 'diocese', l.diocese, 'answers', a.list,
        'checkedAt', to_char(greatest(n.checked_at, n.legacy_updated_at, n.researched_at), 'YYYY-MM-DD'),
        'fromSite', nullif(n.origin = 'site', false)
      )), n.panel)
      FROM n
      LEFT JOIN directory.places p ON p.id = n.place_id
      LEFT JOIN directory.places r ON r.id = p.parent_id AND r.kind = 'region'
      LEFT JOIN links l ON l.church_id = n.id
      LEFT JOIN services s ON s.church_id = n.id
      LEFT JOIN answers a ON a.church_id = n.id
$$;

CREATE OR REPLACE FUNCTION directory.country_payload(p_code TEXT, p_drafts BOOLEAN, p_since TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH c AS (SELECT * FROM directory.places p WHERE p.kind = 'country' AND p.code = p_code),
  -- p_since nulo traz todas
  n AS MATERIALIZED (
    SELECT array_agg(h.id) AS ids FROM directory.churches h JOIN c ON c.id = h.country_id
    WHERE h.status IN ('open', 'closed', 'moved')
      AND (p_since IS NULL OR h.updated_at > p_since
        OR h.id IN (SELECT a.church_id FROM directory.answers a WHERE a.church_id IS NOT NULL AND a.updated_at > p_since))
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
    'churches', (SELECT coalesce(jsonb_agg(r.record ORDER BY r.name, r.slug), '[]')
      FROM directory.church_records((SELECT n.ids FROM n), p_drafts) r),
    'books', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('code', b.code, 'names', b.names, 'year', b.year, 'language', b.language)) || b.data
        ORDER BY b.code), '[]')
      FROM directory.prayer_books b
      WHERE c.data -> 'books' ? b.code OR EXISTS (SELECT 1 FROM directory.organization_prayer_books u
        JOIN directory.organization_places l ON l.organization_id = u.organization_id AND l.place_id = c.id WHERE u.prayer_book = b.code))
  )
  FROM c
$$;

-- Uma igreja fora do site não responde mais pelo próprio endereço; se é repetida, o endereço leva à outra
CREATE OR REPLACE FUNCTION public.directory_find(p_slug TEXT) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('slug', n.slug, 'country', c.code)
  FROM directory.churches n JOIN directory.places c ON c.id = n.country_id
  WHERE n.id = coalesce((SELECT id FROM directory.churches WHERE slug = p_slug AND status <> 'unknown'),
    (SELECT church_id FROM directory.church_redirects WHERE slug = p_slug), (SELECT id FROM directory.churches WHERE slug = p_slug))
$$;

CREATE OR REPLACE FUNCTION directory.sync_legacy() RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  brazil directory.places;
  changed UUID[];
  gone INT;
  found_reports INT;
BEGIN
  -- Uma cópia por vez
  PERFORM pg_advisory_xact_lock(hashtext('directory.sync_legacy'));
  SELECT * INTO brazil FROM directory.places WHERE kind = 'country' AND code = 'BR';
  IF NOT FOUND THEN RAISE EXCEPTION 'Carregue antes os países (pnpm diretorio:sincronizar)'; END IF;
  PERFORM set_config('directory.actor', 'sync_legacy', true);

  -- Jurisdições do site que a carga do repositório ainda não tem
  INSERT INTO directory.organizations (slug, legacy_jurisdiction_id, acronym, names, kind, country_id, website, listed)
  SELECT directory.slugify(j.slug), j.id, j.name, jsonb_build_object('pt', j.full_name), 'national_church', brazil.id, j.website, true
  FROM public.jurisdictions j
  WHERE NOT EXISTS (SELECT 1 FROM directory.organizations o WHERE o.legacy_jurisdiction_id = j.id)
  ON CONFLICT (slug) DO UPDATE SET legacy_jurisdiction_id = excluded.legacy_jurisdiction_id, listed = true;

  INSERT INTO directory.organization_places (organization_id, place_id)
  SELECT o.id, brazil.id FROM directory.organizations o WHERE o.legacy_jurisdiction_id IS NOT NULL
  ON CONFLICT DO NOTHING;

  SELECT coalesce(array_agg(c.id), '{}') INTO changed
  FROM public.churches c LEFT JOIN directory.churches n ON n.id = c.id
  WHERE n.id IS NULL
    -- o que o próprio painel acabou de gravar lá já está aqui
    OR (n.legacy_updated_at IS DISTINCT FROM c.updated_at AND n.legacy_panel_at IS DISTINCT FROM c.updated_at);

  -- Cidades. Um estado que não existe (hoje há um "Centro-Oeste") deixa a cidade ligada direto ao país
  INSERT INTO directory.places (kind, parent_id, slug, names, timezone)
  SELECT DISTINCT ON (coalesce(r.id, brazil.id), directory.slugify(c.city))
    'city', coalesce(r.id, brazil.id), directory.slugify(c.city), jsonb_build_object('pt', btrim(c.city)), coalesce(r.timezone, brazil.timezone)
  FROM public.churches c
  LEFT JOIN directory.places r ON r.kind = 'region' AND r.parent_id = brazil.id AND r.code = upper(btrim(c.state))
  WHERE c.id = ANY (changed) AND directory.slugify(c.city) <> ''
  ON CONFLICT DO NOTHING;

  -- Endereço antigo continua valendo quando o slug muda
  INSERT INTO directory.church_redirects (slug, church_id)
  SELECT n.slug, n.id FROM directory.churches n JOIN public.churches c ON c.id = n.id
  WHERE n.id = ANY (changed) AND n.slug <> c.slug
  ON CONFLICT (slug) DO UPDATE SET church_id = excluded.church_id;

  INSERT INTO directory.churches AS n (id, slug, name, status, country_id, place_id, address, postal_code, latitude, longitude,
    timezone, description, clergy, links, contact_email, origin, legacy_updated_at, created_at)
  SELECT c.id, coalesce(c.slug, directory.slugify(concat_ws('-', c.name, c.city, c.state))), btrim(c.name), 'open', brazil.id, p.id,
    btrim(c.address), btrim(c.postal_code), c.latitude, c.longitude, coalesce(p.timezone, brazil.timezone),
    nullif(btrim(c.description), ''), c.pastors, jsonb_strip_nulls(c.social_media), c.responsible_email, 'site', c.updated_at, c.created_at
  FROM public.churches c
  LEFT JOIN directory.places r ON r.kind = 'region' AND r.parent_id = brazil.id AND r.code = upper(btrim(c.state))
  LEFT JOIN directory.places p ON p.kind = 'city' AND p.parent_id = coalesce(r.id, brazil.id) AND p.slug = directory.slugify(c.city)
  WHERE c.id = ANY (changed)
  ORDER BY c.created_at, c.id
  ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, name = excluded.name, status = CASE WHEN n.status = 'unknown' THEN 'open' ELSE n.status END,
    place_id = excluded.place_id, address = excluded.address, postal_code = excluded.postal_code, latitude = excluded.latitude,
    longitude = excluded.longitude, timezone = excluded.timezone, description = excluded.description, clergy = excluded.clergy,
    links = excluded.links, contact_email = excluded.contact_email, legacy_updated_at = excluded.legacy_updated_at;

  -- Jurisdição: a ligação antiga ganha data de fim, nada se apaga
  UPDATE directory.church_links l SET ended = current_date
  FROM public.churches c JOIN directory.organizations o ON o.legacy_jurisdiction_id = c.jurisdiction_id
  WHERE l.church_id = c.id AND c.id = ANY (changed) AND l.kind = 'jurisdiction' AND l.ended IS NULL AND l.organization_id <> o.id;
  INSERT INTO directory.church_links (church_id, organization_id, kind)
  SELECT c.id, o.id, 'jurisdiction'
  FROM public.churches c JOIN directory.organizations o ON o.legacy_jurisdiction_id = c.jurisdiction_id
  WHERE c.id = ANY (changed)
    AND NOT EXISTS (SELECT 1 FROM directory.church_links l WHERE l.church_id = c.id AND l.kind = 'jurisdiction' AND l.ended IS NULL);

  DELETE FROM directory.services WHERE church_id = ANY (changed);
  INSERT INTO directory.services (church_id, position, kind, weekday, starts_at, weeks, label, raw)
  SELECT c.id, i.n - 1, s.kind, s.weekday, s.starts_at, s.weeks, s.label, i.item
  FROM public.churches c
  CROSS JOIN LATERAL jsonb_array_elements(c.schedules) WITH ORDINALITY i (item, n)
  CROSS JOIN LATERAL directory.parse_schedule(i.item) s
  WHERE c.id = ANY (changed);
  -- A mesma hora em três ou mais dias úteis, sem nome, é expediente da secretaria e não culto
  UPDATE directory.services s SET kind = 'office'
  FROM (SELECT church_id, starts_at FROM directory.services
    WHERE church_id = ANY (changed) AND kind = 'service' AND weekday BETWEEN 1 AND 5 AND label IS NULL AND starts_at IS NOT NULL
    GROUP BY 1, 2 HAVING count(DISTINCT weekday) >= 3) o
  WHERE s.church_id = o.church_id AND s.starts_at = o.starts_at AND s.weekday BETWEEN 1 AND 5 AND s.label IS NULL;

  -- Apagada no painel: sai do ar aqui também, mas o registro fica
  UPDATE directory.churches n SET status = 'unknown'
  WHERE n.origin = 'site' AND n.status <> 'unknown' AND NOT EXISTS (SELECT 1 FROM public.churches c WHERE c.id = n.id);
  GET DIAGNOSTICS gone = ROW_COUNT;

  INSERT INTO directory.reports AS r (legacy_id, church_id, field, message, status, created_at, resolved_at)
  SELECT b.id, c.id, substring(b.bulk_data FROM '\nO que está errado: ([^\n]+)'), b.bulk_data,
    CASE b.status WHEN 'approved' THEN 'resolved' WHEN 'rejected' THEN 'dismissed' ELSE 'pending' END, b.submitted_at, b.reviewed_at
  FROM public.bulk_church_submissions b
  LEFT JOIN directory.churches c ON c.slug = substring(b.bulk_data FROM '\nPágina: \S+/igrejas/[^/\s]+/([^/\s]+)')
  WHERE b.bulk_data LIKE 'TIPO:%'
  ON CONFLICT (legacy_id) DO UPDATE SET status = excluded.status, resolved_at = excluded.resolved_at
    WHERE (r.status, r.resolved_at) IS DISTINCT FROM (excluded.status, excluded.resolved_at);
  GET DIAGNOSTICS found_reports = ROW_COUNT;

  PERFORM directory.refresh_research_tasks();
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('changed', cardinality(changed), 'gone', gone, 'reports', found_reports,
    'churches', (SELECT count(*) FROM directory.churches WHERE status <> 'unknown'));
END $$;

-- Peças do painel ----------------------------------------------------------------------------------------------------

-- Horários no formato do cadastro antigo: [{"day": "1º e 3º domingos", "time": "10:30 Santa Eucaristia"}]
CREATE FUNCTION directory.legacy_schedules(p_services JSONB) RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(CASE WHEN s.item ->> 'kind' = 'note' THEN jsonb_build_object('description', s.item ->> 'label')
    ELSE jsonb_build_object(
      'day', concat_ws(' ', (SELECT string_agg(CASE w.week WHEN '-1' THEN 'último' ELSE w.week || 'º' END, ' e ') FROM jsonb_array_elements_text(s.item -> 'weeks') w (week)),
        (ARRAY['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'])[(s.item ->> 'day')::INT + 1]),
      'time', concat_ws(' ', s.item ->> 'time', s.item ->> 'label')) END ORDER BY s.n), '[]')
  FROM jsonb_array_elements(CASE jsonb_typeof(p_services) WHEN 'array' THEN p_services ELSE '[]' END) WITH ORDINALITY s (item, n)
$$;

-- Grava em public.churches só o que mudou, e devolve a linha de antes
CREATE FUNCTION directory.mirror_legacy(p_church UUID, p_patch JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  old_row JSONB;
  stamp TIMESTAMPTZ;
BEGIN
  SELECT to_jsonb(c) INTO old_row FROM public.churches c WHERE c.id = p_church FOR UPDATE;
  IF old_row IS NULL THEN RETURN NULL; END IF;
  IF (p_patch ->> 'hidden')::BOOLEAN THEN
    DELETE FROM public.churches c WHERE c.id = p_church;
    RETURN old_row;
  END IF;
  UPDATE public.churches c SET
    name = coalesce(p_patch ->> 'name', c.name),
    address = CASE WHEN p_patch ? 'address' THEN coalesce(p_patch ->> 'address', '') ELSE c.address END,
    city = coalesce(p_patch ->> 'city', c.city),
    state = coalesce(p_patch ->> 'region', c.state),
    postal_code = CASE WHEN p_patch ? 'postalCode' THEN coalesce(p_patch ->> 'postalCode', '') ELSE c.postal_code END,
    latitude = coalesce((p_patch ->> 'lat')::NUMERIC, c.latitude),
    longitude = coalesce((p_patch ->> 'lng')::NUMERIC, c.longitude),
    description = CASE WHEN p_patch ? 'description' THEN p_patch ->> 'description' ELSE c.description END,
    pastors = CASE WHEN p_patch ? 'clergy' THEN ARRAY(SELECT jsonb_array_elements_text(CASE jsonb_typeof(p_patch -> 'clergy') WHEN 'array' THEN p_patch -> 'clergy' ELSE '[]' END)) ELSE c.pastors END,
    schedules = CASE WHEN p_patch ? 'services' THEN directory.legacy_schedules(p_patch -> 'services') ELSE c.schedules END,
    social_media = CASE WHEN p_patch ? 'links' THEN jsonb_strip_nulls(c.social_media || (p_patch -> 'links')) ELSE c.social_media END,
    jurisdiction_id = coalesce((SELECT o.legacy_jurisdiction_id FROM directory.organizations o WHERE o.slug = p_patch ->> 'organization'), c.jurisdiction_id)
  WHERE c.id = p_church RETURNING c.updated_at INTO stamp;
  UPDATE directory.churches n SET legacy_panel_at = stamp WHERE n.id = p_church;
  RETURN old_row;
END $$;

CREATE FUNCTION directory.restore_legacy(p_church UUID, p_row JSONB) RETURNS VOID LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  stamp TIMESTAMPTZ;
BEGIN
  IF p_row IS NULL OR p_row = 'null' THEN RETURN; END IF;
  DELETE FROM public.churches c WHERE c.id = p_church;
  INSERT INTO public.churches SELECT * FROM jsonb_populate_record(NULL::public.churches, p_row) RETURNING updated_at INTO stamp;
  UPDATE directory.churches n SET legacy_panel_at = stamp WHERE n.id = p_church;
END $$;

-- Respostas de uma igreja ou de uma jurisdição: {"worship": {"value": [["blended"], []], "sources": ["https://..."]}, "marriage": null}.
-- Null tira a resposta própria (a igreja volta a seguir a diocese e a jurisdição) e fica guardado como rascunho, para a carga não
-- trazer a antiga de volta. Devolve as que valiam antes: {"worship": {"id": "...", "status": "published"}}
CREATE FUNCTION directory.panel_answers(p_church UUID, p_organization UUID, p_answers JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  a RECORD;
  v_old JSONB;
  v_answer UUID;
  replaced JSONB := '{}';
BEGIN
  FOR a IN SELECT e.key, e.value FROM jsonb_each(coalesce(p_answers, '{}')) e JOIN directory.questions q ON q.id = e.key LOOP
    SELECT jsonb_build_object('id', w.id, 'status', w.status) INTO v_old FROM directory.answers w
    WHERE w.question_id = a.key AND w.church_id IS NOT DISTINCT FROM p_church AND w.organization_id IS NOT DISTINCT FROM p_organization AND w.status <> 'retired';
    UPDATE directory.answers w SET status = 'retired' WHERE w.id = (v_old ->> 'id')::UUID;
    INSERT INTO directory.answers (question_id, church_id, organization_id, value, note, status, origin, checked_at)
    VALUES (a.key, p_church, p_organization, nullif(a.value -> 'value', 'null'), nullif(a.value -> 'note', 'null'),
      CASE WHEN nullif(a.value -> 'value', 'null') IS NULL THEN 'draft' ELSE 'published' END, 'panel', now()) RETURNING id INTO v_answer;
    IF jsonb_typeof(a.value -> 'sources') = 'array' THEN
      INSERT INTO directory.sources (url, kind) SELECT DISTINCT u.url, 'web' FROM jsonb_array_elements_text(a.value -> 'sources') u (url)
      ON CONFLICT (url) WHERE network_id IS NULL DO NOTHING;
      INSERT INTO directory.citations (source_id, answer_id)
      SELECT DISTINCT s.id, v_answer FROM jsonb_array_elements_text(a.value -> 'sources') u (url) JOIN directory.sources s ON s.url = u.url AND s.network_id IS NULL;
    END IF;
    replaced := replaced || jsonb_build_object(a.key, v_old);
  END LOOP;
  RETURN replaced;
END $$;

-- Marca avisos e cadastros: [{"source": "report" | "church", "id": "..."}]. Devolve quantos mudaram
CREATE FUNCTION directory.mark_inbox(p_items JSONB, p_status TEXT, p_note TEXT) RETURNS INT LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  a INT;
  b INT;
BEGIN
  UPDATE public.bulk_church_submissions r SET status = p_status, review_notes = p_note, reviewed_at = CASE WHEN p_status <> 'pending' THEN now() END
  FROM jsonb_to_recordset(p_items) i (source TEXT, id UUID) WHERE i.source = 'report' AND r.id = i.id AND r.status <> p_status;
  GET DIAGNOSTICS a = ROW_COUNT;
  UPDATE public.church_submissions r SET status = p_status, review_notes = p_note, reviewed_at = CASE WHEN p_status <> 'pending' THEN now() END
  FROM jsonb_to_recordset(p_items) i (source TEXT, id UUID) WHERE i.source = 'church' AND r.id = i.id AND r.status <> p_status;
  GET DIAGNOSTICS b = ROW_COUNT;
  RETURN a + b;
END $$;

-- Caixa de entrada: as duas filas de hoje numa só. "details" é a versão em dados do aviso, quando houver
CREATE FUNCTION directory.inbox() RETURNS TABLE (source TEXT, id UUID, kind TEXT, status TEXT, at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, note TEXT,
  church_slug TEXT, body JSONB) LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT 'church', s.id, 'church', s.status, s.submitted_at, s.reviewed_at, s.review_notes, NULL,
    to_jsonb(s) - '{id,status,submitted_at,reviewed_at,review_notes}'::TEXT[]
  FROM public.church_submissions s
  UNION ALL
  SELECT 'report', b.id, CASE WHEN b.bulk_data LIKE 'TIPO: AVISO DE ERRO%' AND b.bulk_data !~ '\nPedido: ' THEN 'report' ELSE 'message' END,
    b.status, b.submitted_at, b.reviewed_at, b.review_notes,
    coalesce(CASE WHEN to_jsonb(b) #>> '{details,target,kind}' = 'church' THEN to_jsonb(b) #>> '{details,target,slug}' END,
      substring(split_part(b.bulk_data, 'O que a pessoa escreveu:', 1) FROM '\nPágina: \S+?/(?:igrejas|churches)/\S*?([^/\s?#]+)(?:[?#]\S*)?(?:\n|$)')),
    jsonb_build_object('text', b.bulk_data, 'details', to_jsonb(b) -> 'details')
  FROM public.bulk_church_submissions b
$$;

-- As portas do painel, só para a chave de serviço --------------------------------------------------------------------

CREATE FUNCTION public.directory_panel_home() RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'pending', (SELECT jsonb_build_object('church', count(*) FILTER (WHERE i.kind = 'church'), 'report', count(*) FILTER (WHERE i.kind = 'report'),
      'message', count(*) FILTER (WHERE i.kind = 'message'), 'oldest', min(i.at)) FROM directory.inbox() i WHERE i.status = 'pending'),
    'week', (SELECT jsonb_build_object('resolved', count(*) FILTER (WHERE i.status = 'approved'), 'dismissed', count(*) FILTER (WHERE i.status = 'rejected'))
      FROM directory.inbox() i WHERE i.reviewed_at > now() - INTERVAL '7 days'),
    'corrected', (SELECT count(*) FROM directory.churches c WHERE c.panel IS NOT NULL),
    'countries', (SELECT coalesce(jsonb_agg(jsonb_build_object('code', x.code, 'names', x.names, 'coverage', x.coverage, 'churches', x.churches, 'timed', x.timed) ORDER BY x.churches DESC), '[]')
      FROM (SELECT p.code, p.names, p.coverage, count(*) AS churches,
          count(*) FILTER (WHERE jsonb_typeof(coalesce(c.panel -> 'services', c.research -> 'services')) = 'array'
            OR (NOT coalesce(c.panel ? 'services', false) AND c.id IN (SELECT s.church_id FROM directory.services s WHERE s.weekday IS NOT NULL))) AS timed
        FROM directory.churches c JOIN directory.places p ON p.id = c.country_id WHERE c.status = 'open' GROUP BY p.id) x))
$$;

CREATE FUNCTION public.directory_panel_inbox(p_kind TEXT DEFAULT NULL, p_status TEXT DEFAULT 'pending', p_query TEXT DEFAULT NULL, p_offset INT DEFAULT 0, p_limit INT DEFAULT 40, p_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH box AS MATERIALIZED (SELECT * FROM directory.inbox()),
  matching AS (
    SELECT b.* FROM box b
    WHERE CASE WHEN p_id IS NOT NULL THEN b.id = p_id ELSE (p_kind IS NULL OR b.kind = p_kind) AND (p_status IS NULL OR b.status = p_status)
      AND NOT EXISTS (SELECT 1 FROM regexp_split_to_table(directory.slugify(coalesce(p_query, '')), '-') w (word)
        WHERE position(w.word IN directory.slugify(concat_ws(' ', b.church_slug, b.body))) = 0) END
  ),
  page AS (
    SELECT m.*, row_number() OVER (ORDER BY CASE WHEN m.status = 'pending' THEN NULL ELSE m.reviewed_at END DESC NULLS LAST, m.at DESC) AS n
    FROM matching m ORDER BY n OFFSET p_offset LIMIT p_limit
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matching),
    'counts', (SELECT jsonb_object_agg(k.kind, k.total) FROM (SELECT b.kind, count(*) AS total FROM box b WHERE b.status = 'pending' GROUP BY b.kind) k),
    'items', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('source', p.source, 'id', p.id, 'kind', p.kind, 'status', p.status, 'at', p.at,
        'reviewedAt', p.reviewed_at, 'note', p.note, 'body', p.body,
        'church', (SELECT jsonb_build_object('id', c.id, 'slug', c.slug, 'name', coalesce(c.panel ->> 'name', c.name), 'country', l.code)
          FROM directory.churches c JOIN directory.places l ON l.id = c.country_id WHERE c.slug = p.church_slug),
        'event', (SELECT jsonb_build_object('id', e.id, 'kind', e.kind) FROM directory.panel_events e
          WHERE e.inbox ->> 'id' = p.id::TEXT AND e.undone_at IS NULL ORDER BY e.id DESC LIMIT 1))) ORDER BY p.n), '[]') FROM page p))
$$;

-- Busca em todos os países, inclusive no que está fora do site
CREATE FUNCTION public.directory_panel_search(p_query TEXT DEFAULT NULL, p_country TEXT DEFAULT NULL, p_region TEXT DEFAULT NULL, p_organization TEXT DEFAULT NULL,
  p_filter TEXT DEFAULT NULL, p_offset INT DEFAULT 0, p_limit INT DEFAULT 30) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH words AS (SELECT coalesce(array_agg('%' || w.word || '%') FILTER (WHERE w.word <> ''), '{}') AS list FROM regexp_split_to_table(directory.slugify(coalesce(p_query, '')), '-') w (word)),
  countries AS MATERIALIZED (SELECT p.id, p.code FROM directory.places p WHERE p.kind = 'country'),
  found AS MATERIALIZED (
    SELECT c.id, coalesce(c.panel ->> 'name', c.name) AS name, c.slug, l.code, c.panel_at,
      position(directory.slugify(coalesce(p_query, '')) IN c.slug) AS place_in_slug
    FROM directory.churches c LEFT JOIN countries l ON l.id = c.country_id
    WHERE (p_country IS NULL OR c.country_id = (SELECT k.id FROM countries k WHERE k.code = p_country))
      AND (p_region IS NULL OR coalesce(c.panel ->> 'region', (SELECT r.code FROM directory.places t JOIN directory.places r ON r.id = t.parent_id WHERE t.id = c.place_id AND r.kind = 'region')) = p_region)
      AND (p_organization IS NULL OR coalesce(c.panel ->> 'organization', (SELECT o.slug FROM directory.church_links k JOIN directory.organizations o ON o.id = k.organization_id
        WHERE k.church_id = c.id AND k.kind = 'jurisdiction' AND k.ended IS NULL)) = p_organization)
      AND (SELECT cardinality(w.list) = 0 OR (c.slug || ' ' || translate(lower(concat_ws(' ', c.address, c.postal_code, c.panel ->> 'name', c.panel ->> 'address', c.panel ->> 'city')),
        'áàâãäåéèêëíìîïóòôõöøúùûüçñ', 'aaaaaaeeeeiiiioooooouuuucn')) LIKE ALL (w.list) FROM words w)
      AND CASE p_filter
        WHEN 'corrected' THEN c.panel IS NOT NULL AND c.status <> 'unknown'
        WHEN 'hidden' THEN c.status = 'unknown'
        WHEN 'closed' THEN c.status IN ('closed', 'moved')
        WHEN 'untimed' THEN c.status = 'open' AND CASE WHEN c.panel ? 'services' THEN jsonb_typeof(c.panel -> 'services') <> 'array'
          ELSE coalesce(jsonb_typeof(c.research -> 'services'), 'null') <> 'array' AND c.id NOT IN (SELECT s.church_id FROM directory.services s WHERE s.weekday IS NOT NULL) END
        WHEN 'unplaced' THEN c.status = 'open' AND coalesce((CASE WHEN c.panel ? 'unplaced' THEN c.panel ->> 'unplaced' ELSE c.research ->> 'unplaced' END)::BOOLEAN, false)
        WHEN 'unchecked' THEN c.status = 'open' AND coalesce((CASE WHEN c.panel ? 'unchecked' THEN c.panel ->> 'unchecked' ELSE c.research ->> 'unchecked' END)::BOOLEAN, false)
        ELSE c.status <> 'unknown' END
  ),
  page AS (
    -- quem tem o que foi escrito no começo do endereço vem antes; sem busca, as corrigidas por último no painel
    SELECT f.*, row_number() OVER (ORDER BY CASE WHEN p_filter = 'corrected' THEN f.panel_at END DESC NULLS LAST,
      CASE f.place_in_slug WHEN 1 THEN 0 WHEN 0 THEN 2 ELSE 1 END, f.code <> 'BR', f.name, f.slug) AS n
    FROM found f ORDER BY n OFFSET p_offset LIMIT p_limit
  )
  SELECT jsonb_build_object('total', (SELECT count(*) FROM found),
    'items', (SELECT coalesce(jsonb_agg(r.record || jsonb_strip_nulls(jsonb_build_object('id', p.id, 'slug', p.slug, 'country', p.code, 'corrected', nullif(p.panel_at IS NOT NULL, false),
        'status', (SELECT c.status FROM directory.churches c WHERE c.id = p.id))) ORDER BY p.n), '[]')
      FROM page p JOIN directory.church_records((SELECT array_agg(id) FROM page), true) r ON r.id = p.id))
$$;

-- Uma igreja com tudo o que o painel precisa: como está no site, como era sem as correções, e o que aconteceu com ela
CREATE FUNCTION public.directory_panel_church(p_slug TEXT) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('id', c.id, 'slug', c.slug, 'country', l.code, 'status', c.status, 'origin', c.origin, 'email', nullif(c.contact_email, ''),
    'panel', c.panel, 'record', r.record,
    'sameAs', (SELECT jsonb_build_object('slug', o.slug, 'name', coalesce(o.panel ->> 'name', o.name)) FROM directory.churches o WHERE o.id::TEXT = c.panel ->> 'sameAs'),
    'inbox', (SELECT coalesce(jsonb_agg(jsonb_build_object('source', i.source, 'id', i.id, 'kind', i.kind, 'status', i.status, 'at', i.at, 'body', i.body) ORDER BY i.at DESC), '[]')
      FROM directory.inbox() i WHERE i.church_slug = c.slug),
    'events', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', e.id, 'kind', e.kind, 'changes', e.changes, 'note', e.note, 'actor', e.actor,
        'at', e.created_at, 'undoneAt', e.undone_at)) ORDER BY e.id DESC), '[]') FROM directory.panel_events e WHERE e.church_id = c.id))
  FROM directory.churches c JOIN directory.places l ON l.id = c.country_id CROSS JOIN LATERAL directory.church_records(ARRAY[c.id], true) r
  WHERE c.id = coalesce((SELECT id FROM directory.churches WHERE slug = p_slug), (SELECT church_id FROM directory.church_redirects WHERE slug = p_slug))
$$;

-- O que se pode escolher em cada país. As cidades e as posições vêm do site
CREATE FUNCTION public.directory_panel_country(p_code TEXT) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT directory.country_payload(p_code, true, 'infinity') - 'churches'
$$;

-- Grava uma correção. p_patch no formato de "panel"; p_reset lista o que volta a ser como a pesquisa diz
CREATE FUNCTION public.directory_panel_save(p_church UUID, p_patch JSONB DEFAULT '{}', p_answers JSONB DEFAULT '{}', p_reset TEXT[] DEFAULT '{}',
  p_inbox JSONB DEFAULT NULL, p_note TEXT DEFAULT NULL, p_actor TEXT DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v directory.churches;
  v_panel JSONB;
  v_before JSONB;
  v_event BIGINT;
  v_twin UUID := (p_patch ->> 'sameAs')::UUID;
BEGIN
  PERFORM set_config('directory.actor', coalesce(p_actor, 'panel'), true);
  SELECT * INTO v FROM directory.churches c WHERE c.id = p_church FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Igreja não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF v_twin = p_church THEN RAISE EXCEPTION 'Uma igreja não pode ser repetição dela mesma' USING ERRCODE = 'P0001'; END IF;

  v_panel := (coalesce(v.panel, '{}') - p_reset) || p_patch;
  IF p_patch ? 'links' THEN v_panel := v_panel || jsonb_build_object('links', coalesce(v.panel -> 'links', '{}') || (p_patch -> 'links')); END IF;
  IF p_patch ? 'origins' THEN v_panel := v_panel || jsonb_build_object('origins', coalesce(v.panel -> 'origins', '{}') || (p_patch -> 'origins')); END IF;

  v_before := jsonb_build_object('panel', v.panel, 'status', v.status, 'answers', directory.panel_answers(p_church, NULL, p_answers),
    'legacy', directory.mirror_legacy(p_church, p_patch));
  IF v_twin IS NOT NULL THEN
    v_before := v_before || jsonb_build_object('redirect', (SELECT d.church_id FROM directory.church_redirects d WHERE d.slug = v.slug));
    INSERT INTO directory.church_redirects (slug, church_id) VALUES (v.slug, v_twin) ON CONFLICT (slug) DO UPDATE SET church_id = excluded.church_id;
  END IF;
  UPDATE directory.churches c SET panel = nullif(v_panel, '{}'), panel_at = now(),
    status = CASE WHEN v.status = 'unknown' AND p_patch ? 'hidden' THEN 'open' ELSE v.status END
  WHERE c.id = p_church;

  INSERT INTO directory.panel_events (kind, church_id, inbox, changes, before, note, actor)
  VALUES (CASE WHEN (p_patch ->> 'hidden')::BOOLEAN THEN 'hidden' WHEN p_patch ? 'hidden' THEN 'restored' ELSE 'edited' END, p_church, p_inbox,
    jsonb_strip_nulls(jsonb_build_object('patch', nullif(p_patch, '{}'), 'answers', nullif(p_answers, '{}'), 'reset', nullif(to_jsonb(p_reset), '[]'))), v_before, p_note, p_actor)
  RETURNING id INTO v_event;
  IF p_inbox IS NOT NULL THEN PERFORM directory.mark_inbox(jsonb_build_array(p_inbox), 'approved', p_note); END IF;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('event', v_event, 'church', public.directory_panel_church(v.slug));
END $$;

-- Igreja nova, em qualquer país. p_data no formato de "panel", com name, organization, lat e lng
CREATE FUNCTION public.directory_panel_create(p_country TEXT, p_data JSONB, p_answers JSONB DEFAULT '{}', p_email TEXT DEFAULT NULL,
  p_inbox JSONB DEFAULT NULL, p_note TEXT DEFAULT NULL, p_actor TEXT DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_country directory.places;
  v_region directory.places;
  v_organization directory.organizations;
  v_place UUID;
  v_slug TEXT;
  v_base TEXT;
  v_id UUID := gen_random_uuid();
  v_event BIGINT;
  stamp TIMESTAMPTZ;
  n INT := 1;
BEGIN
  PERFORM set_config('directory.actor', coalesce(p_actor, 'panel'), true);
  SELECT * INTO v_country FROM directory.places p WHERE p.kind = 'country' AND p.code = p_country;
  SELECT * INTO v_organization FROM directory.organizations o WHERE o.slug = p_data ->> 'organization';
  IF v_country.id IS NULL OR v_organization.id IS NULL OR NOT p_data ?& ARRAY['name', 'lat', 'lng'] THEN
    RAISE EXCEPTION 'Faltam o país, a jurisdição, o nome ou o ponto no mapa' USING ERRCODE = 'P0001';
  END IF;
  -- dois toques no botão não criam duas igrejas
  IF p_inbox IS NOT NULL AND EXISTS (SELECT 1 FROM directory.panel_events e WHERE e.kind = 'created' AND e.undone_at IS NULL AND e.inbox ->> 'id' = p_inbox ->> 'id') THEN
    RAISE EXCEPTION 'Este cadastro já foi publicado' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO v_region FROM directory.places p WHERE p.kind = 'region' AND p.parent_id = v_country.id AND p.code = p_data ->> 'region';

  IF directory.slugify(p_data ->> 'city') <> '' THEN
    INSERT INTO directory.places (kind, parent_id, slug, names, timezone)
    VALUES ('city', coalesce(v_region.id, v_country.id), directory.slugify(p_data ->> 'city'), jsonb_build_object('pt', p_data ->> 'city'), coalesce(v_region.timezone, v_country.timezone))
    ON CONFLICT DO NOTHING;
    SELECT p.id INTO v_place FROM directory.places p
    WHERE p.kind = 'city' AND p.parent_id = coalesce(v_region.id, v_country.id) AND p.slug = directory.slugify(p_data ->> 'city');
  END IF;

  -- nome, cidade e sigla do estado, como nos endereços de hoje
  v_base := directory.slugify(concat_ws('-', p_data ->> 'name', p_data ->> 'city', CASE WHEN length(v_region.code) <= 3 THEN v_region.code END));
  v_slug := v_base;
  WHILE EXISTS (SELECT 1 FROM directory.churches c WHERE c.slug = v_slug) OR EXISTS (SELECT 1 FROM directory.church_redirects d WHERE d.slug = v_slug)
    OR EXISTS (SELECT 1 FROM public.churches c WHERE c.slug = v_slug) LOOP
    n := n + 1;
    v_slug := v_base || '-' || n;
  END LOOP;

  IF p_country = 'BR' AND v_organization.legacy_jurisdiction_id IS NOT NULL THEN
    INSERT INTO public.churches (id, slug, name, jurisdiction_id, address, city, state, postal_code, latitude, longitude, schedules, description, pastors, responsible_email, social_media)
    VALUES (v_id, v_slug, p_data ->> 'name', v_organization.legacy_jurisdiction_id, coalesce(p_data ->> 'address', ''), coalesce(p_data ->> 'city', ''), coalesce(p_data ->> 'region', ''),
      coalesce(p_data ->> 'postalCode', ''), (p_data ->> 'lat')::NUMERIC, (p_data ->> 'lng')::NUMERIC, directory.legacy_schedules(p_data -> 'services'), p_data ->> 'description',
      ARRAY(SELECT jsonb_array_elements_text(CASE jsonb_typeof(p_data -> 'clergy') WHEN 'array' THEN p_data -> 'clergy' ELSE '[]' END)), coalesce(p_email, ''),
      jsonb_strip_nulls(coalesce(p_data -> 'links', '{}')))
    RETURNING updated_at INTO stamp;
  END IF;
  INSERT INTO directory.churches (id, slug, name, country_id, place_id, address, postal_code, latitude, longitude, timezone, contact_email, origin, legacy_panel_at, panel, panel_at)
  VALUES (v_id, v_slug, p_data ->> 'name', v_country.id, v_place, p_data ->> 'address', p_data ->> 'postalCode', (p_data ->> 'lat')::DOUBLE PRECISION, (p_data ->> 'lng')::DOUBLE PRECISION,
    coalesce(v_region.timezone, v_country.timezone), p_email, CASE WHEN stamp IS NULL THEN 'panel' ELSE 'site' END, stamp, p_data, now());
  INSERT INTO directory.church_links (church_id, organization_id, kind) VALUES (v_id, v_organization.id, 'jurisdiction');
  INSERT INTO directory.church_links (church_id, organization_id, kind)
  SELECT v_id, o.id, 'diocese' FROM directory.organizations o WHERE o.slug = p_data ->> 'diocese';
  PERFORM directory.panel_answers(v_id, NULL, p_answers);

  INSERT INTO directory.panel_events (kind, church_id, inbox, changes, note, actor)
  VALUES ('created', v_id, p_inbox, jsonb_build_object('patch', p_data), p_note, p_actor) RETURNING id INTO v_event;
  IF p_inbox IS NOT NULL THEN PERFORM directory.mark_inbox(jsonb_build_array(p_inbox), 'approved', p_note); END IF;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('event', v_event, 'church', public.directory_panel_church(v_slug));
END $$;

-- Posições de uma jurisdição ou diocese
CREATE FUNCTION public.directory_panel_profile(p_organization TEXT, p_answers JSONB, p_inbox JSONB DEFAULT NULL, p_actor TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_organization UUID;
  v_event BIGINT;
BEGIN
  SELECT o.id INTO v_organization FROM directory.organizations o WHERE o.slug = p_organization FOR UPDATE;
  IF v_organization IS NULL THEN RAISE EXCEPTION 'Jurisdição não encontrada' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO directory.panel_events (kind, organization_id, inbox, changes, before, actor)
  VALUES ('profile', v_organization, p_inbox, jsonb_build_object('answers', p_answers), jsonb_build_object('answers', directory.panel_answers(NULL, v_organization, p_answers)), p_actor)
  RETURNING id INTO v_event;
  IF p_inbox IS NOT NULL THEN PERFORM directory.mark_inbox(jsonb_build_array(p_inbox), 'approved', NULL); END IF;
  RETURN jsonb_build_object('event', v_event);
END $$;

-- Resolve ou descarta sem mudar nenhuma igreja
CREATE FUNCTION public.directory_panel_mark(p_items JSONB, p_status TEXT, p_note TEXT DEFAULT NULL, p_actor TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  events JSONB;
BEGIN
  IF p_status NOT IN ('approved', 'rejected') THEN RAISE EXCEPTION 'Situação inválida' USING ERRCODE = 'P0001'; END IF;
  WITH made AS (
    INSERT INTO directory.panel_events (kind, church_id, inbox, note, actor)
    SELECT CASE p_status WHEN 'approved' THEN 'resolved' ELSE 'dismissed' END, (SELECT c.id FROM directory.churches c WHERE c.slug = b.church_slug),
      jsonb_build_object('source', b.source, 'id', b.id), p_note, p_actor
    FROM jsonb_to_recordset(p_items) i (source TEXT, id UUID) JOIN directory.inbox() b ON b.source = i.source AND b.id = i.id AND b.status = 'pending'
    RETURNING id)
  SELECT coalesce(jsonb_agg(m.id), '[]') INTO events FROM made m;
  PERFORM directory.mark_inbox(p_items, p_status, p_note);
  RETURN jsonb_build_object('events', events);
END $$;

-- Desfaz: a igreja, as respostas e o cadastro antigo voltam ao que eram, e o aviso volta para a caixa
CREATE FUNCTION public.directory_panel_undo(p_event BIGINT, p_actor TEXT DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  e directory.panel_events;
  a RECORD;
BEGIN
  PERFORM set_config('directory.actor', coalesce(p_actor, 'panel'), true);
  SELECT * INTO e FROM directory.panel_events x WHERE x.id = p_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Mudança não encontrada' USING ERRCODE = 'P0002'; END IF;
  IF e.undone_at IS NOT NULL THEN RAISE EXCEPTION 'Esta mudança já foi desfeita' USING ERRCODE = 'P0001'; END IF;
  IF e.kind NOT IN ('resolved', 'dismissed') AND EXISTS (SELECT 1 FROM directory.panel_events x WHERE x.id > e.id AND x.undone_at IS NULL AND x.kind NOT IN ('resolved', 'dismissed')
    AND x.church_id IS NOT DISTINCT FROM e.church_id AND x.organization_id IS NOT DISTINCT FROM e.organization_id) THEN
    RAISE EXCEPTION 'Há uma mudança mais nova. Desfaça a mais nova primeiro' USING ERRCODE = 'P0001';
  END IF;

  FOR a IN SELECT x.key, x.value FROM jsonb_each(coalesce(nullif(e.before -> 'answers', 'null'), '{}')) x LOOP
    UPDATE directory.answers w SET status = 'retired'
    WHERE w.question_id = a.key AND w.church_id IS NOT DISTINCT FROM e.church_id AND w.organization_id IS NOT DISTINCT FROM e.organization_id AND w.status <> 'retired';
    UPDATE directory.answers w SET status = a.value ->> 'status' WHERE w.id = (a.value ->> 'id')::UUID;
  END LOOP;
  IF e.kind = 'created' THEN
    DELETE FROM public.churches c WHERE c.id = e.church_id;
    UPDATE directory.churches c SET panel = coalesce(c.panel, '{}') || '{"hidden": true}', panel_at = now() WHERE c.id = e.church_id;
  ELSIF e.kind IN ('edited', 'hidden', 'restored') THEN
    IF e.before ? 'redirect' THEN
      DELETE FROM directory.church_redirects d USING directory.churches c WHERE c.id = e.church_id AND d.slug = c.slug;
      INSERT INTO directory.church_redirects (slug, church_id) SELECT c.slug, (e.before ->> 'redirect')::UUID FROM directory.churches c
      WHERE c.id = e.church_id AND e.before ->> 'redirect' IS NOT NULL;
    END IF;
    UPDATE directory.churches c SET panel = nullif(e.before -> 'panel', 'null'), panel_at = CASE WHEN nullif(e.before -> 'panel', 'null') IS NOT NULL THEN now() END,
      status = e.before ->> 'status' WHERE c.id = e.church_id;
    -- pôr de volta no site uma igreja que o cadastro antigo tinha perdido não a recria lá
    PERFORM directory.restore_legacy(e.church_id, e.before -> 'legacy');
  END IF;
  IF e.inbox IS NOT NULL THEN PERFORM directory.mark_inbox(jsonb_build_array(e.inbox), 'pending', NULL); END IF;
  UPDATE directory.panel_events x SET undone_at = now() WHERE x.id = e.id;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('kind', e.kind, 'inbox', e.inbox, 'church', (SELECT public.directory_panel_church(c.slug) FROM directory.churches c WHERE c.id = e.church_id),
    'organization', (SELECT o.slug FROM directory.organizations o WHERE o.id = e.organization_id));
END $$;

CREATE FUNCTION public.directory_panel_history(p_offset INT DEFAULT 0, p_limit INT DEFAULT 40) RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT jsonb_build_object('total', (SELECT count(*) FROM directory.panel_events),
    'items', (SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', e.id, 'kind', e.kind, 'changes', e.changes, 'note', e.note, 'actor', e.actor, 'at', e.created_at,
        'undoneAt', e.undone_at, 'inbox', e.inbox,
        'church', (SELECT jsonb_build_object('slug', c.slug, 'name', coalesce(c.panel ->> 'name', c.name), 'country', l.code)
          FROM directory.churches c JOIN directory.places l ON l.id = c.country_id WHERE c.id = e.church_id),
        'organization', (SELECT jsonb_build_object('slug', o.slug, 'names', o.names) FROM directory.organizations o WHERE o.id = e.organization_id))) ORDER BY e.id DESC), '[]')
      FROM (SELECT * FROM directory.panel_events ORDER BY id DESC OFFSET p_offset LIMIT p_limit) e))
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA directory FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA directory TO service_role;
DO $$
DECLARE f REGPROCEDURE;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p WHERE p.pronamespace = 'public'::REGNAMESPACE AND p.proname LIKE 'directory\_panel\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
