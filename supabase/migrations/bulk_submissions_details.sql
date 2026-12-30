-- Avisos de erro também como dados (página, parte, motivo, respostas com os códigos do quiz),
-- para o painel aplicar a correção sem reler o texto de `bulk_data`. Avisos antigos ficam nulos.
ALTER TABLE public.bulk_church_submissions ADD COLUMN IF NOT EXISTS details JSONB;
COMMENT ON COLUMN public.bulk_church_submissions.details IS 'Aviso de erro como dados: reportDetails em layers/localizador/server/utils/churchReport.ts';
