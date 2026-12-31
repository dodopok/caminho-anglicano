-- Migration: lista de países numa conta só
-- Created: 2026-12-31
--
-- Quase toda página do diretório usa a lista de países, e ela levava 2,7 segundos com o banco livre: a versão de cada um dos 154
-- países com igrejas relia as respostas, as jurisdições e os livros inteiros. Em 31/12, quando o painel refez várias páginas de uma
-- vez, a lista passou dos 8 segundos do limite da API e as páginas saíram com erro. Agora cada tabela é lida uma vez e agrupada por
-- país: 0,13 segundo.
--
-- A lista e as versões saem idênticas às de antes. Se uma versão mudasse, a cópia do país feita no build pareceria velha, e o site
-- iria ao banco buscar as mudanças de todos os países ao mesmo tempo. Por isso o fim deste arquivo compara as versões com as de
-- directory.country_version e desfaz tudo se alguma for diferente. Aquela função fica só para essa conferência; o site não a usa mais.
--
-- Rodar o arquivo inteiro de uma vez, antes de publicar o código que veio com ele. Um não depende do outro, mas é isto que acaba com a
-- demora.

CREATE OR REPLACE FUNCTION public.directory_countries() RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH churches AS MATERIALIZED (
    SELECT h.country_id, count(*) AS total, count(*) FILTER (WHERE h.status = 'open') AS open, max(h.updated_at) AS updated
    FROM directory.churches h GROUP BY h.country_id
  ),
  links AS MATERIALIZED (
    SELECT h.country_id, count(*) AS total, count(l.ended) AS ended
    FROM directory.church_links l JOIN directory.churches h ON h.id = l.church_id GROUP BY h.country_id
  ),
  answers AS MATERIALIZED (
    SELECT h.country_id, count(*) AS total, max(a.updated_at) AS updated
    FROM directory.answers a JOIN directory.churches h ON h.id = a.church_id GROUP BY h.country_id
  ),
  -- O próprio país e os estados dele
  places AS MATERIALIZED (
    SELECT q.country_id, count(*) AS total, max(q.updated_at) AS updated
    FROM (
      SELECT p.id AS country_id, p.updated_at FROM directory.places p WHERE p.kind = 'country'
      UNION ALL SELECT p.parent_id, p.updated_at FROM directory.places p WHERE p.kind = 'region'
    ) q GROUP BY q.country_id
  ),
  dioceses AS MATERIALIZED (
    SELECT o.country_id, count(*) AS total FROM directory.organizations o
    WHERE o.kind IN ('diocese', 'missionary_district') AND o.listed GROUP BY o.country_id
  ),
  -- O que entra igual na versão de todos os países: as respostas sobre jurisdições e dioceses, e as tabelas de organizações e livros
  shared AS MATERIALIZED (
    SELECT a.total, a.updated, concat_ws('|', o.part, l.part, u.part, b.part) AS part
    FROM (SELECT count(*) AS total, max(updated_at) AS updated FROM directory.answers WHERE church_id IS NULL) a,
      (SELECT concat_ws(',', count(*), extract(epoch FROM max(updated_at))) AS part FROM directory.organizations) o,
      (SELECT count(*) AS part FROM directory.organization_places) l,
      (SELECT md5(string_agg(x.organization_id || x.prayer_book || x.position, ',' ORDER BY x.organization_id, x.position)) AS part
        FROM directory.organization_prayer_books x) u,
      (SELECT md5(string_agg(to_jsonb(x)::TEXT, ',' ORDER BY x.code)) AS part FROM directory.prayer_books x) b
  )
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names, 'coverage', c.coverage,
    'churches', nullif(n.open, 0),
    'dioceses', d.total,
    -- As mesmas partes, na mesma ordem, de directory.country_version
    'version', CASE WHEN n.open > 0 THEN md5(concat_ws('|',
      concat_ws(',', n.total, extract(epoch FROM n.updated)),
      concat_ws(',', coalesce(l.total, 0), coalesce(l.ended, 0)),
      concat_ws(',', s.total + coalesce(a.total, 0), extract(epoch FROM greatest(s.updated, a.updated))),
      s.part,
      concat_ws(',', p.total, extract(epoch FROM p.updated))
    )) END
  )) ORDER BY c.coverage DESC, c.names ->> 'pt'), '[]')
  FROM directory.places c CROSS JOIN shared s
  LEFT JOIN churches n ON n.country_id = c.id
  LEFT JOIN links l ON l.country_id = c.id
  LEFT JOIN answers a ON a.country_id = c.id
  LEFT JOIN places p ON p.country_id = c.id
  LEFT JOIN dioceses d ON d.country_id = c.id
  WHERE c.kind = 'country'
$$;

DO $$
DECLARE wrong TEXT;
BEGIN
  SELECT string_agg(e.entry ->> 'code', ', ') INTO wrong
  FROM jsonb_array_elements(public.directory_countries()) e (entry)
  JOIN directory.places c ON c.kind = 'country' AND c.code = e.entry ->> 'code'
  WHERE e.entry ->> 'version' IS DISTINCT FROM CASE WHEN e.entry ? 'churches' THEN directory.country_version(c.id) END;
  IF wrong IS NOT NULL THEN RAISE EXCEPTION 'A versão mudou em: %. Nada foi alterado.', wrong; END IF;
END $$;
