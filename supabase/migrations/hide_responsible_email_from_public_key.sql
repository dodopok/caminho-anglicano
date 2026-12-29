-- O e-mail do responsável serve para falar com a igreja, não para aparecer no site.
-- A chave pública (anon) continua lendo a tabela churches, menos essa coluna.
-- O site e o painel usam a service_role, que não muda.
--
-- Uma coluna nova em churches só fica visível para a chave pública se entrar nesta lista.
-- Para desfazer: grant select on public.churches to anon, authenticated;
revoke select on public.churches from anon, authenticated;
grant select (
  id, name, slug, jurisdiction_id, address, city, state, postal_code,
  latitude, longitude, schedules, description, pastors, social_media,
  created_at, updated_at
) on public.churches to anon, authenticated;
