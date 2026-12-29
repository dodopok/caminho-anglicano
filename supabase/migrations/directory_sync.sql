-- Migration: cópia das igrejas de hoje para o banco mundial (etapa 1)
-- Created: 2026-12-29
--
-- directory.sync_legacy() pode rodar quantas vezes for preciso: só mexe no que mudou em public.churches desde a última
-- cópia. As tabelas de hoje continuam sendo a referência até a virada; aqui elas são apenas lidas.
-- directory.check_legacy() compara campo a campo e devolve uma linha por diferença.

CREATE FUNCTION directory.unaccent(value TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(normalize(value, NFD), '[\u0300-\u036f]', '', 'g')
$$;

CREATE FUNCTION directory.slugify(value TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = '' AS $$
  SELECT trim(BOTH '-' FROM regexp_replace(lower(directory.unaccent(value)), '[^a-z0-9]+', '-', 'g'))
$$;

-- Os horários de hoje são texto livre: {"day": "1º e 3º domingos", "time": "10h30"}, {"day": "Domingo:", "time": "10h e 17h"},
-- {"day": "Estudo Bíblico", "time": "Quinta às 20h"}. Devolve uma linha por dia e hora.
CREATE FUNCTION directory.parse_schedule(item JSONB)
RETURNS TABLE (kind TEXT, weekday SMALLINT, starts_at TIME, weeks SMALLINT[], label TEXT)
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  day_words CONSTANT TEXT[] := ARRAY['doming', 'segund', 'terc', 'quart', 'quint', 'sext', 'sabad'];
  time_re CONSTANT TEXT := '(?<![\d-])([01]?\d|2[0-3])\s*(?:h(?:oras)?\s*([0-5]\d)?|:\s*([0-5]\d)\s*h?)(?!\d)';
  original TEXT := btrim(CASE jsonb_typeof(item)
    WHEN 'string' THEN item #>> '{}'
    ELSE concat_ws(' ', item ->> 'day', item ->> 'time', item ->> 'description') END);
  plain TEXT := lower(directory.unaccent(original));
  days SMALLINT[];
  times TIME[];
  ordinals SMALLINT[];
  rest TEXT;
  what TEXT;
BEGIN
  IF coalesce(original, '') = '' THEN RETURN; END IF;

  SELECT array_agg((i - 1)::SMALLINT ORDER BY i) INTO days
  FROM generate_subscripts(day_words, 1) i WHERE plain ~ ('\m' || day_words[i]);
  IF plain ~ '\msegunda(-feira)? (a|ate) sexta' THEN days := ARRAY[1, 2, 3, 4, 5]; END IF;

  SELECT array_agg(DISTINCT make_time(m[1]::INT, coalesce(m[2], m[3], '0')::INT, 0)) INTO times
  FROM regexp_matches(plain, time_re, 'g') m;
  SELECT array_agg(DISTINCT m[1]::SMALLINT) INTO ordinals FROM regexp_matches(original, '([1-5])\s*[ºª°]', 'g') m;

  IF days IS NULL AND times IS NULL THEN
    RETURN QUERY SELECT 'note'::TEXT, NULL::SMALLINT, NULL::TIME, NULL::SMALLINT[], original;
    RETURN;
  END IF;

  rest := regexp_replace(original, '\m(domingos?|segundas?|ter[cç]as?|quartas?|quintas?|sextas?|s[aá]bados?)(\s*-?\s*feiras?)?\M', ' ', 'gi');
  rest := regexp_replace(rest, time_re, ' ', 'gi');
  rest := regexp_replace(rest, '[1-5]\s*[ºª°]|\mde cada m[eê]s\M|\mdo m[eê]s\M', ' ', 'gi');
  rest := regexp_replace(rest, '\s+', ' ', 'g');
  -- sobra de ligação nas pontas: "- e às", "( ... )"
  FOR i IN 1..4 LOOP
    rest := regexp_replace(rest, '^([\s:;,.()–-]+|(e|às|as|a|ao|aos)\M)+|([\s:;,.()–-]+|\m(e|às|as|a))+$', '', 'gi');
  END LOOP;
  rest := nullif(rest, '');
  what := CASE WHEN lower(directory.unaccent(coalesce(rest, ''))) ~ '(estudo|celula|ebd|escola|oracao|grupo|ensaio|jovens|encontro)'
    THEN 'activity' ELSE 'service' END;

  -- 00:00 é campo deixado em branco no cadastro, não culto à meia-noite
  RETURN QUERY
  SELECT what, d, nullif(h, TIME '00:00'), ordinals, rest
  FROM unnest(coalesce(days, ARRAY[NULL::SMALLINT])) d CROSS JOIN unnest(coalesce(times, ARRAY[NULL::TIME])) h;
END $$;

CREATE FUNCTION directory.sync_legacy() RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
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
  WHERE n.id IS NULL OR n.legacy_updated_at IS DISTINCT FROM c.updated_at;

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

-- O que falta em cada igreja. Abre a tarefa quando falta e fecha quando alguém preenche
CREATE FUNCTION directory.refresh_research_tasks() RETURNS VOID LANGUAGE sql SET search_path = '' AS $$
  WITH needed AS (
    SELECT c.id, f.field, f.reason
    FROM directory.churches c
    LEFT JOIN directory.places p ON p.id = c.place_id
    LEFT JOIN directory.places up ON up.id = p.parent_id
    CROSS JOIN LATERAL (VALUES
      ('schedule', 'missing', NOT EXISTS (SELECT 1 FROM directory.services s WHERE s.church_id = c.id AND s.kind IN ('service', 'activity') AND s.weekday IS NOT NULL)),
      ('diocese', 'missing', NOT EXISTS (SELECT 1 FROM directory.church_links l WHERE l.church_id = c.id AND l.kind = 'diocese' AND l.ended IS NULL)),
      ('contact', 'missing', c.links = '{}'),
      ('region', 'conflict', up.kind = 'country' AND EXISTS (SELECT 1 FROM directory.places r WHERE r.kind = 'region' AND r.parent_id = up.id))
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

CREATE FUNCTION directory.check_legacy()
RETURNS TABLE (church_id UUID, field TEXT, old_value TEXT, new_value TEXT) LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT c.id, f.field, f.old_value, f.new_value
  FROM public.churches c
  LEFT JOIN directory.churches n ON n.id = c.id
  LEFT JOIN directory.places p ON p.id = n.place_id
  LEFT JOIN directory.places r ON r.id = p.parent_id AND r.kind = 'region'
  LEFT JOIN directory.church_links l ON l.church_id = c.id AND l.kind = 'jurisdiction' AND l.ended IS NULL
  LEFT JOIN directory.organizations o ON o.id = l.organization_id
  CROSS JOIN LATERAL (VALUES
    ('id', c.id::TEXT, n.id::TEXT),
    ('slug', c.slug, n.slug),
    ('name', btrim(c.name), n.name),
    ('address', btrim(c.address), n.address),
    ('postal_code', btrim(c.postal_code), n.postal_code),
    ('city', directory.slugify(c.city), p.slug),
    ('state', c.state, r.code),
    ('latitude', c.latitude::DOUBLE PRECISION::TEXT, n.latitude::TEXT),
    ('longitude', c.longitude::DOUBLE PRECISION::TEXT, n.longitude::TEXT),
    ('description', nullif(btrim(c.description), ''), n.description),
    ('pastors', c.pastors::TEXT, n.clergy::TEXT),
    ('social_media', jsonb_strip_nulls(c.social_media)::TEXT, n.links::TEXT),
    ('responsible_email', c.responsible_email, n.contact_email),
    ('jurisdiction', c.jurisdiction_id::TEXT, o.legacy_jurisdiction_id::TEXT),
    ('schedules', c.schedules::TEXT, coalesce((SELECT jsonb_agg(s.raw ORDER BY s.position)
      FROM (SELECT DISTINCT ON (position) position, raw FROM directory.services WHERE church_id = c.id) s), '[]')::TEXT)
  ) f (field, old_value, new_value)
  WHERE f.old_value IS DISTINCT FROM f.new_value
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA directory FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA directory TO service_role;
