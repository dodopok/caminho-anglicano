-- Migration: perfis conferidos vêm do repositório
-- Created: 2026-12-29
--
-- Quem confere um perfil marca a data em "reviewed" (layers/diretorio/data/jurisdicoes.json e dioceses.json). A carga manda a
-- lista inteira, {"reviewed": {"iab": "2026-12-29"}}: as respostas dessas jurisdições ficam `published`, e as das outras voltam
-- a `proposed`, que o site mostra com o aviso "em revisão". O que foi mudado no painel não é tocado.

CREATE FUNCTION directory.review_profiles(p_reviewed JSONB) RETURNS JSONB LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  changed INT;
BEGIN
  PERFORM set_config('directory.actor', 'load_seed', true);
  UPDATE directory.answers a
  SET status = CASE WHEN p_reviewed ? o.slug THEN 'published' ELSE 'proposed' END, checked_at = (p_reviewed ->> o.slug)::TIMESTAMPTZ
  FROM directory.organizations o
  WHERE o.id = a.organization_id AND a.origin = 'seed' AND a.status IN ('proposed', 'published')
    AND a.status <> CASE WHEN p_reviewed ? o.slug THEN 'published' ELSE 'proposed' END;
  GET DIAGNOSTICS changed = ROW_COUNT;
  PERFORM set_config('directory.actor', '', true);
  RETURN jsonb_build_object('reviewed', changed);
END $$;

CREATE OR REPLACE FUNCTION public.directory_load(p_seed JSONB) RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  SELECT CASE
    WHEN p_seed ? 'records' THEN directory.load_churches(p_seed -> 'records')
    WHEN p_seed ? 'slugs' THEN directory.retire_churches(p_seed ->> 'country', p_seed -> 'slugs')
    WHEN p_seed ? 'reviewed' THEN directory.review_profiles(p_seed -> 'reviewed')
    ELSE directory.load_seed(p_seed) || directory.sync_legacy()
  END
$$;

GRANT EXECUTE ON FUNCTION directory.review_profiles(JSONB) TO service_role;
