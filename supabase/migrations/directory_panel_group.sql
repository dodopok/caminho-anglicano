-- Uma publicação do painel pode resolver vários avisos da mesma igreja.
-- O evento guarda o principal e os outros em "also": {"source": "report", "id": "...", "also": [{"source": "report", "id": "..."}]}.
-- Só troca o corpo de duas funções: o painel que já está no ar continua funcionando igual.

-- Marca avisos e cadastros: [{"source": "report" | "church", "id": "...", "also": [...]}]. Devolve quantos mudaram
CREATE OR REPLACE FUNCTION directory.mark_inbox(p_items JSONB, p_status TEXT, p_note TEXT) RETURNS INT LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_items JSONB;
  a INT;
  b INT;
BEGIN
  SELECT jsonb_agg(x.item) INTO v_items FROM (
    SELECT i.item FROM jsonb_array_elements(p_items) i (item)
    UNION ALL
    SELECT o.item FROM jsonb_array_elements(p_items) i (item), jsonb_array_elements(coalesce(i.item -> 'also', '[]')) o (item)) x;
  UPDATE public.bulk_church_submissions r SET status = p_status, review_notes = p_note, reviewed_at = CASE WHEN p_status <> 'pending' THEN now() END
  FROM jsonb_to_recordset(v_items) i (source TEXT, id UUID) WHERE i.source = 'report' AND r.id = i.id AND r.status <> p_status;
  GET DIAGNOSTICS a = ROW_COUNT;
  UPDATE public.church_submissions r SET status = p_status, review_notes = p_note, reviewed_at = CASE WHEN p_status <> 'pending' THEN now() END
  FROM jsonb_to_recordset(v_items) i (source TEXT, id UUID) WHERE i.source = 'church' AND r.id = i.id AND r.status <> p_status;
  GET DIAGNOSTICS b = ROW_COUNT;
  RETURN a + b;
END $$;

CREATE OR REPLACE FUNCTION public.directory_panel_inbox(p_kind TEXT DEFAULT NULL, p_status TEXT DEFAULT 'pending', p_query TEXT DEFAULT NULL, p_offset INT DEFAULT 0, p_limit INT DEFAULT 40, p_id UUID DEFAULT NULL)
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
          WHERE (e.inbox ->> 'id' = p.id::TEXT OR e.inbox -> 'also' @> jsonb_build_array(jsonb_build_object('id', p.id))) AND e.undone_at IS NULL ORDER BY e.id DESC LIMIT 1))) ORDER BY p.n), '[]') FROM page p))
$$;
