# Painel

Fica em `/portal-do-douglas` e cuida das igrejas do diretório: lê avisos de erro e cadastros,
corrige, publica, junta repetidas e guarda as posições de cada jurisdição. Só a conta de
`ADMIN_EMAIL` entra.

## Telas

| Endereço | O que faz |
| --- | --- |
| `/` | O que espera por você, igrejas com horário em cada país e as últimas mudanças |
| `/caixa` e `/caixa/<id>` | Avisos, cadastros e mensagens. O aviso já chega com a correção preenchida, e os da mesma igreja vêm juntos |
| `/igrejas`, `/igrejas/<slug>`, `/igrejas/nova` | Busca, planilha, ficha inteira e cadastro à mão ou pelo Google |
| `/jurisdicoes` e `/jurisdicoes/<slug>` | O que cada jurisdição ou diocese afirma |
| `/historico` | Tudo o que o painel mudou, com desfazer |

Qualquer aviso ou cadastro abre em `/portal-do-douglas/caixa/<id>`. Os endereços do painel antigo
levam aos novos (`nuxt.config.ts`).

Os avisos que esperam sobre a mesma igreja ficam numa linha da caixa e numa tela só (`lib/group.ts`).
Cada um pode ser desmarcado ou descartado; publicar grava tudo de uma vez e resolve os marcados, e
desfazer devolve todos. O evento guarda o principal em `inbox` e os outros em `inbox.also`
(`supabase/migrations/directory_panel_group.sql`). O que a sugestão não sabe pôr na ficha começa
desmarcado, para não sumir sem ser visto. Onde dois avisos discordam, vale o mais novo, com um alerta.

Atalhos: `/` ou `Ctrl K` busca uma igreja, `J` e `K` andam na caixa, `Ctrl Enter` publica.

## Como uma correção chega ao site

1. A tela manda só o que mudou (`lib/form.ts`, `patchOf`), e `server/utils/panelSchemas.ts`
   recusa qualquer campo que não conhece.
2. `directory_panel_save` (em `supabase/migrations/directory_panel.sql`) grava em `directory` com
   `origin = 'panel'`, que a carga dos arquivos nunca sobrescreve, e nas igrejas do Brasil também
   em `public.churches`, que o mapa antigo lê.
3. O estado de antes fica em `directory.panel_events`: desfazer devolve a igreja e o aviso.
4. Em produção, criar, editar ou desfazer dispara a atualização da ficha nas duas línguas no
   servidor (`server/utils/churchRefresh.ts`). A resposta confirma a gravação no banco. A Vercel
   pode ainda estar refazendo as páginas quando o painel mostra o link.
5. Se os logs indicarem falha, repita com `POST /api/admin/refresh` na sessão de administrador,
   enviando `country` e `slug`. O prazo de segurança das páginas internas é de sete dias.
   Alterações de perfil de jurisdição e listas seguem esse prazo. A API do mapa mantém dez minutos.

Toda a escrita passa pelas funções `public.directory_panel_*`, abertas só à service key.

## Onde está cada coisa

| Pasta | O que tem |
| --- | --- |
| `lib/` | Regras sem tela: ler um aviso, sugerir a correção, montar o que mudou, planilha |
| `composables/` | Entrada, pedidos ao servidor, avisos na tela, caixa, mapa |
| `components/Pn*.vue` | Peças das telas. `PnEditor` é a ficha, usada na caixa, na igreja e no cadastro |
| `server/` | Endpoints, conferência da conta e dos dados, endereços e Telegram |
| `assets/painel.css` | Só o que o painel acrescenta ao visual do diretório |

O painel só roda no navegador (`ssr: false`), e nenhum visitante do site baixa o código dele.

## Preparar

- `ADMIN_EMAIL`: a conta que entra. Crie o usuário com senha no Supabase, em Authentication.
- `SUPABASE_SERVICE_KEY`: a chave do servidor.
- `GEOAPIFY_API_KEY`: acha o ponto pelo endereço.
- `NUXT_PUBLIC_GOOGLE_MAPS_API_KEY`: o mapa da ficha. Sem ela, dá para colar um link do Google Maps.
- `GOOGLE_MAPS_SERVER_API_KEY`: "Copiar do Google" no cadastro. Sem ela, o resto funciona.

Testes: `pnpm vitest run layers/admin`.
