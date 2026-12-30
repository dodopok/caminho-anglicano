-- Migration: uma publicação por vez no banco
-- Created: 2026-12-30
--
-- Dois pull requests mesclados com segundos de diferença viram duas publicações ao mesmo tempo. Em 30/12 as duas carregaram as
-- fichas juntas, e o banco parou de responder. Agora cada publicação pede a vez antes de carregar e copiar, e espera a outra
-- terminar (layers/diretorio/scripts/turn.ts).
--
-- A vez vale por 3 minutos e é renovada enquanto a publicação trabalha: a que cai no meio não segura as próximas. `loaded` é a hora
-- do commit carregado por último, para uma publicação mais velha não pôr dados velhos por cima dos novos.
--
-- Rodar ANTES de publicar o código que a usa. Sem ela, o código avisa e segue sem esperar, como antes.

CREATE TABLE directory.turn (
  id BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),           -- uma linha só
  holder TEXT,
  until TIMESTAMPTZ,
  loaded BIGINT NOT NULL DEFAULT 0
);
INSERT INTO directory.turn DEFAULT VALUES;
ALTER TABLE directory.turn ENABLE ROW LEVEL SECURITY;
GRANT ALL ON directory.turn TO service_role;

-- Pede ou renova a vez, anota o commit que vai carregar (p_loading) ou a devolve (p_done). {"mine": false} é a vez de outra.
-- Roda com os direitos de quem chama: só o service_role alcança o schema directory.
CREATE FUNCTION public.directory_turn(p_holder TEXT, p_loading BIGINT DEFAULT NULL, p_done BOOLEAN DEFAULT false)
RETURNS JSONB LANGUAGE sql SET search_path = '' AS $$
  WITH taken AS (
    UPDATE directory.turn SET
      holder = CASE WHEN NOT p_done THEN p_holder END,
      until = CASE WHEN NOT p_done THEN now() + interval '3 minutes' END,
      loaded = coalesce(p_loading, loaded)
    WHERE holder = p_holder OR (NOT p_done AND (holder IS NULL OR until < now()))
    RETURNING loaded
  )
  SELECT jsonb_build_object('mine', EXISTS (SELECT FROM taken), 'loaded', coalesce((SELECT loaded FROM taken), 0))
$$;
GRANT EXECUTE ON FUNCTION public.directory_turn(TEXT, BIGINT, BOOLEAN) TO service_role;
