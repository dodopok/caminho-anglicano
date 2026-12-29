-- Migration: igreja que saiu da pesquisa também sai do site
-- Created: 2026-12-29
--
-- A pesquisa revê a própria lista: tira repetidas, o que não era igreja e o que mudou de nome. O script de carga manda, no fim
-- de cada país, todos os endereços que valem; igreja que só a pesquisa conhecia e não está mais entre eles deixa de aparecer.
-- Nada é apagado: se voltar à lista, a carga seguinte a reabre com os mesmos número e histórico.

CREATE FUNCTION directory.retire_churches(p_country TEXT, p_slugs JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  retired INT;
BEGIN
  PERFORM set_config('directory.actor', 'load_churches', true);
  UPDATE directory.churches c SET status = 'unknown'
  FROM directory.places p
  WHERE p.id = c.country_id AND p.kind = 'country' AND p.code = p_country
    AND c.origin = 'research' AND c.status <> 'unknown' AND NOT p_slugs ? c.slug;
  GET DIAGNOSTICS retired = ROW_COUNT;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('retired', retired);
END $$;

-- A porta da carga recebe os dados do repositório, um lote de fichas ({"records": [...]}) ou a lista do que vale num país
-- ({"country": "US", "slugs": [...]})
CREATE OR REPLACE FUNCTION public.directory_load(p_seed JSONB) RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  SELECT CASE
    WHEN p_seed ? 'records' THEN directory.load_churches(p_seed -> 'records')
    WHEN p_seed ? 'slugs' THEN directory.retire_churches(p_seed ->> 'country', p_seed -> 'slugs')
    ELSE directory.load_seed(p_seed) || directory.sync_legacy()
  END
$$;

-- As igrejas continuantes dos Estados Unidos agora aparecem cada uma com seu nome
UPDATE directory.organizations SET listed = false WHERE slug = 'continuing-churches-us';

GRANT EXECUTE ON FUNCTION directory.retire_churches(TEXT, JSONB) TO service_role;
