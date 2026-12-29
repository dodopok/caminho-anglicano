-- Migration: versão dos países grandes
-- Created: 2026-12-29
--
-- Os Estados Unidos têm 5 MB de igrejas, e juntar tudo leva mais de um segundo no banco. O site publica uma cópia pronta do
-- país (layers/diretorio/scripts/sincronizar.ts) e só a usa enquanto a versão for a mesma; se algo mudar no banco, volta a ler
-- daqui. A versão muda quando qualquer linha usada em directory_country muda.

CREATE FUNCTION directory.country_version(p_country UUID) RETURNS TEXT LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT md5(concat_ws('|',
    (SELECT concat_ws(',', count(*), extract(epoch FROM max(n.updated_at))) FROM directory.churches n WHERE n.country_id = p_country),
    (SELECT concat_ws(',', count(*), count(l.ended)) FROM directory.church_links l JOIN directory.churches n ON n.id = l.church_id
      WHERE n.country_id = p_country),
    (SELECT concat_ws(',', count(*), extract(epoch FROM max(a.updated_at))) FROM directory.answers a
      LEFT JOIN directory.churches n ON n.id = a.church_id WHERE a.church_id IS NULL OR n.country_id = p_country),
    (SELECT concat_ws(',', count(*), extract(epoch FROM max(o.updated_at))) FROM directory.organizations o),
    (SELECT count(*) FROM directory.organization_places),
    (SELECT md5(string_agg(b.organization_id || b.prayer_book || b.position, ',' ORDER BY b.organization_id, b.position)) FROM directory.organization_prayer_books b),
    (SELECT md5(string_agg(to_jsonb(b)::TEXT, ',' ORDER BY b.code)) FROM directory.prayer_books b),
    (SELECT concat_ws(',', count(*), extract(epoch FROM max(p.updated_at))) FROM directory.places p
      WHERE p.id = p_country OR (p.parent_id = p_country AND p.kind = 'region'))
  ))
$$;

GRANT EXECUTE ON FUNCTION directory.country_version(UUID) TO service_role;

-- A mesma função de antes, agora com a versão de quem tem igrejas demais
CREATE OR REPLACE FUNCTION public.directory_countries() RETURNS JSONB LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'code', c.code, 'slug', c.slug, 'slugEn', coalesce(c.slug_en, c.slug), 'names', c.names, 'coverage', c.coverage,
    'churches', nullif(n.total, 0),
    'dioceses', nullif((SELECT count(*) FROM directory.organizations o WHERE o.country_id = c.id AND o.kind IN ('diocese', 'missionary_district') AND o.listed), 0),
    'version', CASE WHEN n.total > 1500 THEN directory.country_version(c.id) END
  )) ORDER BY c.coverage DESC, c.names ->> 'pt'), '[]')
  FROM directory.places c
  CROSS JOIN LATERAL (SELECT count(*) AS total FROM directory.churches h WHERE h.country_id = c.id AND h.status = 'open') n
  WHERE c.kind = 'country'
$$;
