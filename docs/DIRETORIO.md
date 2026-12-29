# Diretório mundial de igrejas

`layers/diretorio` é a busca mundial de igrejas anglicanas: `/igrejas` em português e
`/churches` em inglês. As duas têm textos e endereços próprios, e a mesma busca, o mesmo
quiz e os mesmos dados. `/localizador`, `/widget/**`, a home e o painel não mudaram.

## Onde fica cada coisa

| Parte | Lugar |
| --- | --- |
| Tabelas (schema `directory`, fora da API pública) | `supabase/migrations/*directory*.sql` |
| Dados que vivem no repositório | `layers/diretorio/data/*.json` |
| Regras sem Vue: busca, quiz, horários, endereços, SEO | `layers/diretorio/lib` |
| Textos | `layers/diretorio/lib/text/{pt,en}.ts` |
| Páginas | `components/DirPage.vue`, uma só, que lê o endereço |
| Servidor | `server/api/diretorio`, `server/utils/directory.ts` |
| Testes | `layers/diretorio/tests` (`pnpm vitest run layers/diretorio`) |

## De onde vêm os dados

- **Igrejas do Brasil:** do cadastro de sempre (`public.churches`). O painel continua
  gravando lá; a função `directory_refresh()` copia o que mudou, no máximo a cada 10
  minutos.
- **Países, jurisdições, dioceses, livros de oração e igrejas de Portugal:** dos arquivos
  em `data/`, levados ao banco por `pnpm diretorio:sincronizar`.
- **Correções feitas no banco** com `origin = 'panel'` nunca são sobrescritas pela carga.

`pnpm diretorio:sincronizar` pode rodar quantas vezes for preciso. Na Vercel ele roda antes
do build (`vercel.json`), em produção e na branch `novo-site`; prévias de outras branches
não carregam nada.

## Níveis de cada país (`coverage`)

| Nível | O que aparece | Hoje |
| --- | --- | --- |
| 3 | Igrejas, com endereço e horários | Brasil e Portugal |
| 2 | Dioceses, comparadas entre si | Estados Unidos, Inglaterra, Canadá e outros |
| 1 | A província e o site dela | Os demais |

Para abrir um país no nível 3 basta carregar as igrejas dele e mudar `coverage`.

## Perfis de jurisdições e dioceses

Cada resposta (tradição, culto, ordenação, casamento) tem `status`, fontes e nota:

- `published`: conferida; aparece sempre.
- `proposed`: pesquisada, mas ainda não conferida por uma pessoa; aparece só fora de
  produção (`runtimeConfig.directoryDrafts`), com um aviso.
- sem valor: não achamos posição pública. Isso nunca conta como diferença no quiz.

Enquanto os perfis estiverem em `proposed`, o quiz em produção indica igrejas só por
distância e horário. Conferir os perfis é um passo antes do lançamento.

## Endereços

Os brasileiros são os mesmos de antes, para não perder o que o Google já indexou. Quem monta
e lê todos é `lib/routes.ts`; um endereço antigo ou torto recebe um 301 para o certo.
`/sitemap-diretorio.xml` lista tudo, nos dois idiomas.

O cache da borda (`isr`) ignora a query: por isso só a busca lê a query, e no navegador.

Para o inglês passar a `findanglican.com`, trocar `directorySites.en` em
`layers/diretorio/nuxt.config.ts` e apontar o domínio para o mesmo projeto da Vercel.

## Avisos de erro e cadastros

Todo dado tem um "Está errado?" ao lado. Avisos e cadastros usam os mesmos endpoints do
localizador (`/api/submissions/report` e `/api/submissions/church`), e chegam ao painel e ao
Telegram como antes.

## Voltar atrás

Tirar `./layers/diretorio` do `extends` em `nuxt.config.ts` e `buildCommand` do
`vercel.json`. As páginas antigas de `/igrejas` continuam no repositório e voltam a
responder; as tabelas do schema `directory` podem ficar, porque nada do site antigo as lê.
