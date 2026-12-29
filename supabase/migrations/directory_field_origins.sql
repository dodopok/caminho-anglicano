-- Migration: a fonte de cada parte da ficha
-- Created: 2026-12-29
--
-- A ficha passa a trazer "origins": {"services": "https://...", "clergy": "https://...", "place": ..., "contact": ..., "books",
-- "features", "languages"}. Quando o cadastro é mais novo que a pesquisa, o que ele já tem vale, e a fonte lida para aquele
-- campo não pode aparecer ao lado de um dado que não veio dela.

CREATE OR REPLACE FUNCTION directory.merge_church(p_base JSONB, p_research JSONB, p_researched DATE, p_edited DATE) RETURNS JSONB
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN p_research IS NULL THEN p_base
    WHEN p_edited IS NULL OR p_researched >= p_edited THEN p_base || p_research
      || jsonb_strip_nulls(jsonb_build_object('links', nullif(coalesce(p_base -> 'links', '{}') || coalesce(p_research -> 'links', '{}'), '{}')))
    ELSE (p_research - 'origins') || p_base
      || jsonb_strip_nulls(jsonb_build_object(
        'links', nullif(coalesce(p_research -> 'links', '{}') || coalesce(p_base -> 'links', '{}'), '{}'),
        'origins', (SELECT jsonb_object_agg(o.key, o.value) FROM jsonb_each(coalesce(p_research -> 'origins', '{}')) o
          WHERE NOT p_base ? (CASE o.key WHEN 'place' THEN 'address' WHEN 'contact' THEN 'links' ELSE o.key END))))
  END
$$;
