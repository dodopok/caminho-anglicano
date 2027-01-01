# Diretório mundial de igrejas

`layers/diretorio` é a busca mundial de igrejas anglicanas: `/igrejas` em português e
`/churches` em inglês. As duas têm textos e endereços próprios, e a mesma busca, o mesmo
quiz e os mesmos dados. `/widget/**` não mudou, e o painel está explicado em
`layers/admin/README.md`.

O antigo `/localizador` redireciona para cá (`server/routes/localizador.get.ts`), com a
jurisdição de `?jurisdicao=`. Os endereços antigos de `/igrejas` são os mesmos; uma cidade que
não existe leva ao estado (`placeAbove`, em `lib/routes.ts`). As páginas antigas continuam em
`layers/localizador`: sem `./layers/diretorio` no `extends`, voltam a responder.

## Onde fica cada coisa

| Parte | Lugar |
| --- | --- |
| Tabelas (schema `directory`, fora da API pública) | `supabase/migrations/*directory*.sql` |
| Dados que vivem no repositório | `layers/diretorio/data/*.json` |
| Regras sem Vue: busca, quiz, horários, endereços, SEO | `layers/diretorio/lib` |
| Textos | `layers/diretorio/lib/text/{pt,en}.ts` |
| Páginas | `components/DirPage.vue`, uma só, que lê o endereço |
| O que só roda no navegador (troca de telas, espera pelo primeiro toque) | `layers/diretorio/client` |
| Como cada país é guardado e lido (índice e partes) | `lib/dataset.ts` |
| A jurisdição em todos os países | `lib/abroad.ts` |
| Servidor | `server/api/diretorio`, `server/utils/directory.ts` |
| Testes | `layers/diretorio/tests` (`pnpm vitest run layers/diretorio`) |

## De onde vêm os dados

- **Igrejas do Brasil:** do cadastro de sempre (`public.churches`). O painel grava
  lá e no `directory` ao mesmo tempo; a função `directory_refresh()` copia o que mudou, no máximo a cada 10
  minutos.
- **Países, jurisdições, dioceses, livros de oração e fichas de igrejas:** dos arquivos em `data/`, levados ao banco por `pnpm diretorio:sincronizar`.
- **Correções feitas no banco** com `origin = 'panel'` nunca são sobrescritas pela carga.

`pnpm diretorio:sincronizar` pode rodar quantas vezes for preciso. Na Vercel ele roda antes
do build (`vercel.json`), mas só o de produção carrega: a prévia de uma branch velha traria
dados velhos de volta.

**Uma publicação por vez.** Dois pull requests mesclados em seguida viram duas publicações, e em 30/12/2026
duas cargas ao mesmo tempo derrubaram o banco. Por isso cada build pede a vez antes de carregar e copiar
(`scripts/turn.ts`, tabela `directory.turn`) e espera a outra devolver. A vez vence sozinha em 3 minutos sem
renovação. O build de um commit mais velho que o último carregado só faz as cópias; `DIRETORIO_CARGA=tudo` força.

## Ficha de cada igreja

O que a pesquisa acha fica numa ficha por igreja, em `data/igrejas/` (um arquivo por país, ou por
estado nos Estados Unidos). A carga leva a
ficha a `directory.churches.research` e liga a igreja à diocese; se a igreja ainda não existe,
ela é criada com `origin = 'research'`.

```json
{
  "slug": "paroquia-sao-joao-sao-paulo-sp",
  "country": "BR", "organization": "ieab", "diocese": "dasp", "checked_at": "2026-12-29",
  "data": {
    "name": "…", "address": "…", "postalCode": "…", "city": "…", "region": "SP",
    "lat": 0, "lng": 0, "approximate": false,
    "links": { "website": "…", "instagram": "…", "facebook": "…", "youtube": "…", "phone": "…", "whatsapp": "…" },
    "clergy": "…",
    "services": [{ "day": 0, "time": "10:30", "label": "…", "language": "ja" }],
    "languages": ["pt", "ja"],
    "books": ["loc_1928_en"],
    "features": { "children": true, "access": null, "online": true },
    "sources": ["https://…"]
  },
  "answers": { "worship": { "value": [["solemn"], ["blended"]], "sources": ["https://…"] } },
  "ids": { "overture": "…" }
}
```

- **Quem vale:** entre o cadastro (painel) e a pesquisa, vale o mais novo; o outro só preenche o
  que falta. `null` quer dizer "não achamos", nunca "não tem".
- **Sem dado pessoal:** nunca pôr e-mail na ficha. O repositório é público.
- **Ponto no mapa:** o do Brasil foi conferido com o CNEFE, o cadastro de endereços do Censo 2022
  (IBGE), por rua, número, CEP e bairro. Sem rua nem número, `approximate` avisa que o ponto é
  aproximado. O "Como chegar" manda ao Google o nome e o endereço escrito, e o ponto só quando não
  há número (`directionsTo` em `lib/seo.ts`).
- **Quem saiu da lista:** depois de cada país, a carga manda os endereços que valem. Igreja que só
  a pesquisa conhecia e não está mais entre eles deixa de aparecer (`status = 'unknown'`), sem ser
  apagada.
- **`books`:** o livro de oração que a própria igreja diz usar, pelo código do Ordo. Vale mais que o da
  jurisdição no convite do Ordo. Só entra quando está escrito no site dela.
- **`mainBook`:** o livro do culto principal, quando a página da igreja diz qual é e os horários não bastam para saber: a
  St Michael Cornhill só tem culto no meio da semana, todo do livro de 1662. Nas outras, sai dos horários (abaixo, em Inglaterra).
- **`unplaced`:** não sabemos o ponto, só a cidade ou o departamento. `lat` e `lng` são do centro da
  cidade ou da sede do departamento, porque o banco exige um ponto, mas nem o mapa nem a distância os
  usam: a igreja aparece na lista, depois das outras. `area` guarda o povoado ou o bairro quando a
  fonte não diz a rua.
- **`listedIn`:** ano da página de onde vieram os dados, quando ela é antiga e não achamos nada mais
  novo. A ficha avisa.
- **`unchecked`:** a ficha veio só de base aberta, e a página avisa. Sai quando alguém confere no
  site da igreja.
- **Bases abertas:** endereço, telefone e redes que vieram do Overture Maps levam o id em
  `ids.overture`. A licença é CDLA Permissive 2.0, que pede manter o texto da licença com os dados.

### Estados Unidos

As fichas de `data/igrejas/us-*.json` juntam a lista oficial da ACNA, as das igrejas continuantes
(ACC, APA, APCK, UECNA, EMC, HCCAR e OAC) e o Overture Maps, que é de onde vêm quase todas as da Igreja Episcopal: o
site dela não publica uma lista que dê para ler. A diocese sai do condado, pelo território de cada
uma. Cerca de 600 não
dizem "Episcopal" no nome (Grace Cathedral, Trinity Wall Street): foram achadas pela lista do Anglicans
Online, por nome e cidade, e em metade delas o endereço do site também bate. Onde o nome diz "Anglican" mas não sabemos a jurisdição, a igreja fica em `unconfirmed-us`,
marcada com `unconfirmed` em `jurisdicoes.json`: ela aparece na busca, mas não conta como
jurisdição. O que foi lido no site da própria igreja (culto, livro, línguas) vale mais que a base
aberta, e a ficha deixa de ser `unchecked`. O horário também pode vir da lista da diocese; o do site da
igreja vale mais.

Em dezembro de 2026 um programa leu os sites delas (até sete páginas de cada um, respeitando o
`robots.txt`) e tirou horário, clero, estilo de culto, livro, línguas e o que há para crianças e
acessibilidade. Só entra o que está escrito, e só quando a página traz o endereço, o telefone ou a
cidade da igreja. Quando duas páginas do mesmo site discordam, vale a tabela da página inicial; sem
ela, o horário fica em branco. Site que não existe mais, ou que hoje é de outra coisa, sai da ficha.
Doutrina (`tradition`, `marriage`) só entra quando a igreja diz isso de si mesma, na primeira pessoa.

O fuso é o do lugar (`lib/timezones.ts`), porque o país tem seis. E enquanto menos de 30% das igrejas de
um país tiverem horário, os filtros de dia e hora ficam desligados (`ENOUGH_TIMES`): ligados cedo demais,
eles esconderiam quase todas. Os Estados Unidos já passaram disso. O horário aparece na página de cada igreja que já tem. Com o filtro ligado, a lista conta quantas
igrejas ficaram de fora por não termos o horário delas, e um toque mostra todas (`countWithoutTimes`).

Dia, período, tradição, casamento e jurisdição aceitam mais de uma escolha: dentro de um filtro basta a igreja
ter uma delas, e os filtros entre si se somam como exigências. No endereço vão separadas por vírgula
(`?org=acna,acc,apa`), e os endereços antigos, com uma só, continuam valendo. A ordenação segue com uma
escolha, porque as duas respostas se excluem.

O mapa oficial da Igreja Episcopal (episcopalassetmap.org, com autorização confirmada em 29/12/2026)
entra depois de tudo isso, só para completar: o horário de quem não tinha nenhum, o site que faltava
e as igrejas que a base aberta não trazia. Ele nem sempre está em dia (comparado com o site da igreja,
o domingo não bate em 13% dos casos), por isso:

- o que o site da igreja diz vale sempre mais, e o horário que só está no mapa aparece com o aviso
  `t.church.fromMap`;
- igreja nova só entra com horário no mapa ou com site próprio que abre e confere; o mapa ainda lista
  igreja que já fechou;
- o clero do mapa não entra: um em cada cinco nomes já mudou.

Os programas e as listas lidas ficam fora do repositório, na pasta da pesquisa do projeto.

A lista da APA é a do mapa oficial (anglicanprovince.org/find-a-church), conferida em 31/12/2026: 37 igrejas, e as
37 estão nas fichas. O ciclo de oração dela traz ainda a St. Francis, de Bossier City, mas o site da igreja diz que ela é
da ACC, e é assim que fica. O endereço da Holy Angels é o do site dela, em Aloha: o mapa ainda mostra o antigo, em Wilsonville.

A lista da AMiA (Anglican Mission in America) é a do site dela (theamia.org/find-an-amia-church), lida em 31/12/2026: 13
igrejas, 12 delas nas fichas. Falta a New Hope Mission, de St. Peters, que não tem site nem endereço na lista.
A lista não traz endereços: eles são do site de cada igreja.

`continuante-independente` é da igreja do movimento continuante que diz no próprio site que não pertence a nenhuma
jurisdição maior (a Saint Luke's, de Sedona); `independente`, da que não é continuante. Sem essa declaração, ela fica em
`unconfirmed-us`. "Continuing Anglican" é uma família de várias jurisdições (`family`), não o nome de uma.

A diocese do Mid-South (`acna-mid-south`) foi aprovada pela ACNA em junho de 2026, com igrejas que eram da
Diocese do Sul. A lista de igrejas é a do site dela (midsouthdiocese.org/churches), lida em 31/12/2026: 14. A ACNA fala em
15, e a do Texas não tem nome publicado. Ela ainda não tem sede, por isso a ficha não traz `see`, e o ponto no mapa
é o centro das 14 igrejas. Quando houver bispo (eleição prevista para a primavera de 2027 nos Estados Unidos), atualizar o perfil em `dioceses.json`.

**Ponto no mapa.** Em 31/12/2026 os 7.500 endereços foram comparados com o geocodificador do Census e, onde os dois
discordavam em mais de 300 m, com o cadastro nacional de endereços (NAD, do Departamento de Transportes) e o OpenStreetMap.
O Census sozinho não basta: ele calcula o número pelo meio da quadra, troca "North" por "South" e às vezes erra por mais de
1 km onde o NAD confirma o nosso ponto. Igreja sem endereço e sem o ponto confirmado leva `approximate`, porque a base
aberta costuma pôr nela o centro da cidade.

### Canadá

A base é a lista nacional da Igreja Anglicana do Canadá (findachurch.ca, com autorização confirmada
em 29/12/2026), mais as listas que cada diocese publica. O Overture Maps completa telefone, site e
redes, e o que só existe nele foi conferido à mão: ou é de outra igreja, ou já fechou, ou fica em
`unconfirmed-ca`. As da ACNA (`anic`) e das continuantes vêm das listas delas. O número da igreja na
lista nacional fica em `ids.findachurch`.

O horário vem, nesta ordem, do site da igreja, da lista da diocese e da lista nacional. Muitas
paróquias têm um site só para várias igrejas: aí o horário só entra quando a página diz de qual delas
é. Do clero entra quem está à frente; honorários e visitantes ficam de fora. "BCP" numa igreja
canadense é o livro de 1962 e "BAS", o de 1985.

### Porto Rico e Ilhas Virgens

A base é o mapa da Igreja Episcopal (episcopalassetmap.org, com autorização confirmada em
29/12/2026), com o horário do site da Diocese de Porto Rico onde o mapa não traz. Hospital, hospice,
colégio e escritórios ficaram de fora. Em Porto Rico as igrejas cultuam em espanhol
(`writtenLanguage`), e o livro da jurisdição aparece na edição em espanhol. As Ilhas Virgens
Britânicas são da mesma diocese que as Americanas. Os mapas vêm do Censo dos EUA e do Natural Earth.

### Inglaterra

A base é o A Church Near You (achurchnearyou.com), o buscador oficial da Igreja da Inglaterra, com
autorização confirmada em 29/12/2026. Cada paróquia cuida da própria página lá, e o número dela fica
em `ids.acny`. As fichas ficam num arquivo por condado cerimonial (`eng-<condado>.json`), que é a região
da Inglaterra no site: o código do condado é o nome dele em inglês.

- **Livro de 1662:** na Inglaterra, "BCP" e "prayer book" querem dizer o livro de 1662, e muita igreja o usa só às 8h ou no meio da
  semana. O nome do culto guarda o livro ("Holy Communion, BCP"), e `bcpUse` (`lib/main-service.ts`) diz se ele é o do culto
  principal: o de domingo entre 9h e 13h que mais se repete no mês, visto semana a semana. Sem culto de manhã, vale o da
  tarde. Só com o das 8h na lista, ou com todos em BCP numa página que também fala do Common Worship, não afirmamos nada.
  Um `worship` "traditional" não pode vir só de um culto BCP ocasional (`tests/main-service.test.ts` acusa). Numa amostra
  sorteada de 73 igrejas lida no A Church Near You em 31/12/2026, a regra acertou 67.
- **Horário:** os cultos que se repetem. Quando a página só diz que os horários mudam e manda ver o
  calendário, a ficha leva um recado (`kind: "note"`) em vez de um horário.
- **Cidade:** a que a igreja escreve no endereço, ou a do código postal, pelo GeoNames. Nome de bairro
  eleitoral ("… Ward") nunca é cidade.
- **Telefone celular não entra:** quase sempre é o pessoal do pároco.
- **Tradição:** só quando a própria igreja usa a palavra para falar de si. Quem se diz da Society, ou sob os
  cuidados dos bispos de Fulham, Richborough, Beverley ou Oswestry, leva `ordination: "deacons"`, com a
  página como fonte.
- **Código postal:** a busca aceita "SW1A", "SW1A 1AA" e põe as igrejas mais perto na frente
  (`BRITISH` em `lib/search.ts`, que vale também na Escócia).

Condados e códigos postais têm dados da Ordnance Survey, do Royal Mail e do ONS (Open Government Licence v3.0),
com o crédito na página "Sobre os dados".

### De onde veio cada dado

`data.sources` lista as páginas lidas, e `data.origins` diz qual delas trouxe cada parte: `place`
(endereço), `contact`, `services`, `clergy`, `books`, `features` e `languages`. O que veio da base
aberta aponta para `https://overturemaps.org/`. Cada resposta em `answers` tem as suas `sources`. A
página da igreja mostra essa fonte embaixo de cada parte. Se o cadastro do site for mais novo que a
pesquisa, a fonte daquele campo some (`directory.merge_church`).

Os nomes dos países em `data/paises.json` são os de uso comum no Brasil e em inglês, não os oficiais: é
o que a pessoa digita na busca, e o endereço da página sai deles. Mudar um nome muda o endereço.

### Jurisdição em mais de um país

O endereço da página de uma jurisdição é o de um país, mas ela mostra as igrejas de todos: primeiro as do país, depois "Em outros
países". O build grava `jurisdicoes.json.gz` com o que cada jurisdição tem em cada país (`addPresence`), e o servidor lê só esse
arquivo; a folha pede `/api/diretorio/jurisdicao/<slug>`. Uma correção feita no painel chega a essa lista na publicação seguinte.
País com mais de 300 igrejas dela (`MAX_LISTED`) aparece com o número e o link, sem a lista. Até 60 igrejas lá fora, todos os países
já vêm abertos.

### Como responder por uma igreja

| Campo | O que vale como prova |
| --- | --- |
| `worship` | A descrição do culto principal no site ou nas redes: vestes, incenso, órgão, banda. Um valor por estilo de culto que ela mesma oferece. Um culto BCP às 8h ou no meio da semana não diz como é o de domingo |
| `emphasis`, `tradition` | O que a igreja diz de si. Nunca deduzir pelo nome ou pela foto |
| `ordination` | Declaração pública, ou mulheres no clero dela |
| `marriage` | Só declaração pública da própria igreja. Nunca deduzir |
| `features` | Página de crianças, acessibilidade ou transmissão. Sem página, `null` |

No quiz, a resposta da igreja vem primeiro, depois a da diocese, depois a da jurisdição, e a tela
diz de onde veio cada uma. Resposta herdada pesa menos que a da própria igreja.

### Argentina

As igrejas das duas dioceses da Igreja Anglicana da América do Sul no país, tiradas do site delas
(anglicana.org.ar) e conferidas uma a uma. Das 172, só 24 são urbanas, com endereço e quase sempre com
horário. As 148 rurais, no norte, têm só o nome, o departamento e o clero, e entram com `unplaced` e
`listedIn`. O ponto das urbanas é o do lugar marcado no mapa da página de cada uma. O contorno das províncias é do
Natural Earth 1:10m (domínio público).

### Chile e Uruguai

`cl.json`: 126 igrejas, 58 com horário, refeitas em 30/12/2026 com a planilha nova: 88 da Igreja Anglicana do Chile em
quatro dioceses, 34 da Igreja Episcopal Anglicana do Chile (`ieach`) e 4 independentes. Na Araucanía a única lista é uma
imagem de julho de 2020, com nome e localidade: as 21 sem sinal mais novo saem com `listedIn` 2020 e `unchecked`. Da `ieach`
só entram as comunidades com atividade recente, quase todas sem endereço (`unplaced`); as outras 27 da lista dela são só nomes
de lugares e ficam de fora.
`uy.json`: 4 igrejas da diocese do Uruguai; das outras sete da lista de 2005, quatro constam como fechadas e três não
têm fonte recente. As regiões do Chile e os departamentos do Uruguai vêm do Natural Earth 1:10m (sem a Ilha de
Páscoa), e parte dos pontos, do OpenStreetMap.

### Escócia

`sct.json`: 307 igrejas, 300 da Igreja Episcopal Escocesa e 7 da Rede Anglicana na Europa (`anie`), 270 com horário.
A primeira carga veio do Church Finder da SEC; a de 30/12/2026, do site de cada igreja. Culto
de só uma parte do ano ("da Páscoa a outubro") entra como nota, não como horário. Nas ilhas, `city` é o nome da
ilha, que é o que se procura. Congregação que se reúne em casa de família aparece só com o nome da ilha.

As regiões são as 32 áreas de conselho: a de cada igreja sai do código postal (GeoNames), e o contorno, do Natural
Earth 1:10m, com a Ilha de Arran devolvida a North Ayrshire e sem Saint Kilda. As Shetland ficam no lugar verdadeiro,
sem quadro ao lado: na Escócia isso é tema sensível, e a lei pede assim nos mapas públicos.

### Portugal

26 igrejas, conferidas uma a uma em 29/12/2026 (`pt.json`): 15 da Igreja Lusitana, 9 da Diocese na Europa
(Igreja da Inglaterra) e 2 da ACE. As da Igreja Lusitana guardam o endereço de página que já tinham. O país fica
sem regiões, para não mudar esses endereços; Algarve e Madeira entram na lista de cidades, para a busca achar.
Oito pontos vêm do OpenStreetMap, com crédito em "Sobre os dados". Quatro igrejas sem ponto conhecido
levam `unplaced`. O contorno do mapa é do Natural Earth 1:10m: o continente e a Madeira.

### Gales, Irlanda, Nova Zelândia, África do Sul, Austrália e México

Conferidos em 29 e 30/12/2026, a partir das listas oficiais de cada diocese e dos sites das igrejas (a Irlanda, com uma
planilha nova em 30/12). Horário só entra
quando está numa página da igreja ou da diocese; culto que não é de toda semana leva `weeks`, e o que não cabe em dia
e hora vira nota (`kind: "note"`), traduzida em `lib/notes.ts`.

| Arquivo | Igrejas | Com horário | Regiões |
| --- | --- | --- | --- |
| `wls.json` | 1.220 | 396 | os 22 condados |
| `ie.json` | 1.101 | 963 | os condados das duas partes da ilha, numa página só, como a Church of Ireland |
| `nz.json` | 595 | 370 | as 16 regiões e as ilhas Chatham |
| `za.json` | 868 | 259 | as 9 províncias |
| `au.json` | 2.164 | 1.523 | os 8 estados e territórios |
| `mx.json` | 168 | 41 | os estados |

- **Cidade e bairro:** nas cidades grandes `city` é a cidade (Sydney, Auckland, Cape Town) e o subúrbio vai em `area`.
- **Sem ponto:** onde só se sabe a localidade, a ficha leva `unplaced` e coordenadas com duas casas. São muitas na
  Irlanda (350) e na África do Sul (577). Ponto de rua com o mesmo nome em outro bairro não serve: a ficha fica sem ponto.
- **Endereço da página:** o `slug` é único no mundo inteiro. Quando já existe em outro país, ganha a região no fim
  (`st-johns-mansfield-vic`); `tests/sheets.test.ts` acusa a repetição, que a carga descartaria sem avisar.
- **Jurisdições fora da província:** REACH-SA, a Diocese do Cruzeiro do Sul, a TAC, a ACC, a Free Church of England, a
  Rede Anglicana na Europa e, no México, a diocese do Sudoeste da ACNA.
- **México:** desde 2022 dois grupos usam o nome Iglesia Anglicana de México. A província reconhecida pela Comunhão
  Anglicana é `anglican-church-of-mexico`; as igrejas dos bispos Gómez Osnaya e Martín Trejo ficam em
  `iam-gomez-osnaya-martin-trejo`, com dioceses próprias (`iam-gomez-*`, `iam-martin-sureste`) e texto neutro. O centro
  do CEP mexicano no GeoNames erra por até 30 km: onde não bate com o bairro, a ficha usa o bairro ou fica sem ponto.
- **Contornos:** Natural Earth 1:10m. As ilhas Chatham não aparecem no mapa da Nova Zelândia.

### Resto da Europa, Ilha de Man, Jersey e Guernsey

São 332 igrejas em 36 países e ilhas (`fr.json`, `es.json`, `im.json`...), 285 com horário, lidas em 29 e 30/12/2026.
A base é a parte de fora da Inglaterra do A Church Near You; as da Igreja Episcopal vêm do mapa dela e dos sites.

- **Jurisdições:** as capelanias são da Diocese na Europa (`diocese-in-europe-church-of-england`), e as americanas, da
  Convocação (`tec`, diocese `tec-europe`). Na Ilha de Man vale a Diocese de Sodor and Man; em Jersey e Guernsey, a de
  Salisbury. Portugal continua como estava.
- **Regiões:** só França e Espanha têm. Nos outros países são poucas igrejas, e a lista vai direto ao ponto. As Canárias
  vão num quadro ao lado do mapa da Espanha e têm fuso próprio (`lib/timezones.ts`).
- **Endereço:** o templo costuma ser emprestado, então a ficha leva o lugar do culto, não o do escritório. Celular,
  e-mail e nome de contato que apareciam nos textos ficaram de fora.
- **Mapa:** Natural Earth 1:10m. Em Mônaco, em Gibraltar e nas ilhas o desenho é tão pequeno que os pontos do início
  usam três casas decimais (`DirHomeMap.vue`).

### Igreja Espanhola Reformada Episcopal (IERE)

São 37 igrejas em `es.json`, 27 com horário, conferidas em 31/12/2026. Com as 41 capelanias da Diocese na Europa, a Espanha tem 78.
A base é o mapa de paróquias do site da IERE (anglicanos.es/parroquias), que ela mantém em dia: já traz a ermida de Aguadulce, cedida
em abril de 2026.

- **Barcelona:** a paróquia do Buen Pastor não está no mapa, mas a IERE deu notícia dela em dezembro de 2025. O endereço é o do guia da
  cidade, e o horário não foi achado.
- **Pontos:** os do mapa, conferidos no CartoCiudad, o geocodificador oficial da Espanha. Santiago, Salamanca, Aguadulce e La Manga
  estavam no lugar errado e foram corrigidos pelo endereço ou pelo link da própria ficha. Cáceres não tem endereço e leva `unplaced`.
- **Mesmo templo:** em Las Palmas e em Palma a IERE se reúne no templo da capelania inglesa. São comunidades diferentes, com fichas
  diferentes.
- **Valência:** em 2025 parte da congregação saiu e formou a Comunidad Anglicana Evangélica de Valencia, ligada ao Gafcon. A ficha é a da
  paróquia que ficou na IERE, na Calle Dos de Abril.
- **Fora da lista:** o diretório da FEREDE ainda traz León, Sabiñánigo, Águilas e Huércal de Almería, com endereços antigos. Sem sinal
  recente, não entraram.
- **Contato:** celular de clérigo não entra; a ficha leva ao mapa da IERE, onde a própria igreja os publica.

### Moçambique, Angola, Sri Lanka, Malásia, Singapura, Taiwan, Bermudas, Jamaica e Ilhas Cayman

São 883 igrejas, conferidas em 30/12/2026 nas listas das dioceses; 133 têm horário, e quase todas as outras só têm o
que a diocese publica.

| Arquivo | Igrejas | Com horário | Sem ponto | Regiões |
| --- | --- | --- | --- | --- |
| `mz.json` | 126 | 0 | 50 | as províncias |
| `ao.json` | 103 | 0 | 73 | as províncias, com o arcediagado em `area` |
| `lk.json` | 121 | 58 | 7 | as províncias |
| `my.json` | 179 | 1 | 21 | os estados |
| `sg.json` | 27 | 22 | 3 | nenhuma |
| `tw.json` | 19 | 18 | 1 | nenhuma |
| `bm.json` | 12 | 11 | 0 | nenhuma |
| `jm.json` | 295 | 23 | 27 | os distritos (*parishes*) |
| `ky.json` | 1 | 0 | 0 | nenhuma |

- **Moçambique e Angola:** a fonte é a ALMA, a ligação da Diocese de Londres com os dois países. Em Cabo Delgado, onde há
  conflito armado, a ficha não traz o clero.
- **Sem ponto:** quando só se sabe a cidade e ela tem mais de 200 mil pessoas, a ficha leva `unplaced`, porque o centro não
  diz onde a igreja fica. Em cidade menor, o ponto é o do centro, marcado como aproximado.
- **Jamaica:** *parish* é o distrito civil, não a paróquia. Kingston e St. Andrew são uma região só, porque são governados
  juntos e a cidade ocupa os dois. Muitos lugares têm nome repetido na ilha; o ponto só entra
  quando cai no distrito certo.
- **Taiwan:** o nome da igreja vai em inglês e em chinês, e o do clero em chinês, como a diocese escreve. A língua
  do culto é `cmn` (mandarim) ou `nan` (taiwanês).
- **Contornos:** Natural Earth 1:10m.

### Japão, Coreia do Sul, Hong Kong, Macau e Filipinas

São 1.078 igrejas, conferidas em 30/12/2026 nas listas das dioceses; 232 têm horário.

| Arquivo | Igrejas | Com horário | Sem ponto | Regiões |
| --- | --- | --- | --- | --- |
| `jp.json` | 299 | 182 | 10 | as províncias (*prefectures*) |
| `kr.json` | 122 | 1 | 5 | as províncias e as cidades metropolitanas |
| `hk.json` | 47 | 45 | 0 | a ilha, Kowloon e os Novos Territórios |
| `mo.json` | 4 | 4 | 0 | nenhuma |
| `ph.json` | 606 | 0 | 208 | as províncias |

- **Nomes:** no Japão e na Coreia do Sul o nome da igreja vai em inglês e na língua do país, e o do clero como a diocese escreve.
- **Japão:** o culto é em japonês e a ficha só diz a língua quando é outra. "Nas festas" vem das páginas das dioceses, e o aviso
  fica junto dos horários.
- **Hong Kong e Macau:** cada culto traz a língua (`yue` é cantonês).
- **Filipinas:** a lista oficial só dá sítio, *barangay*, município e província, sem horário nem clero. O *barangay* vai em `area`,
  e o ponto é o dele no GeoNames, marcado como aproximado. Quando o lugar não está no GeoNames, a ficha leva `unplaced`. Nome
  igual em outro município não serve. "Preaching station" é um ponto de missão, e a ficha avisa. Maguindanao segue como uma
  província só, porque o contorno é de antes da divisão de 2022.

### América Latina, Caribe, Ásia, Oriente Médio e Norte da África

São 859 igrejas em 50 países e territórios, conferidas em 30/12/2026; 48 têm horário e 231 estão sem ponto.

| Arquivos | Igrejas | De onde vêm |
| --- | --- | --- |
| `hn`, `ht`, `do`, `ec`, `co`, `ve` | 368 | mapa da Igreja Episcopal |
| `cu` | 49 | a página de clero da Friends of the Episcopal Church of Cuba |
| `tt`, `bb`, `bs`, `vc`, `gd`, `lc`, `gy`, `bz`, `ag`, `kn`, `ms`, `aw`, `tc` | 210 | listas das dioceses (Trinidad, Ilhas de Barlavento) e base aberta |
| `cr`, `pa`, `gt`, `ni`, `sv`, `bo`, `pe`, `py` | 57 | a diocese da Costa Rica; nos outros, base aberta |
| `mm`, `id`, `th`, `bd`, `kh`, `vn`, `la` | 99 | listas das dioceses |
| `eg`, `ae`, `cy`, `il`, `jo`, `ps`, `lb`, `om`, `kw`, `bh`, `qa`, `iq`, `tn`, `dz`, `et` | 76 | dioceses e sites das igrejas; em Israel, na Palestina e na Jordânia, a Wikipédia; no Líbano, a página de paróquias da diocese |

- **Migrações:** `directory_dioceses_abroad.sql` vai ao banco antes da publicação (sem ela a diocese de outro país não aparece na ficha);
  `directory_india.sql`, depois (tira da lista a jurisdição que juntava as duas da Índia).
- **Regiões:** só em Honduras, Haiti, República Dominicana, Equador, Colômbia, Venezuela, Cuba, Trindade e Tobago, Barbados,
  Bahamas, Costa Rica, Mianmar e Indonésia. Nos outros há poucas igrejas, e o mapa é um contorno só.
- **Ponto:** quase todo ponto do mapa da Igreja Episcopal é aproximado. O que era só o centro da cidade deu lugar ao da aldeia ou
  do bairro no GeoNames; quando não há, a ficha leva `unplaced`.
- **Lista antiga:** as igrejas da Diocese de Singapura na Indonésia, na Tailândia, no Camboja, no Vietnã e no Laos vêm de uma lista
  de 2020 (Laos, 2022) e levam `listedIn`; as que só estão na base aberta levam `unchecked`.
- **Segurança:** no Iraque a ficha só diz a cidade, e nos campos de refugiados da Tailândia, só o lugar. Líbia e Iêmen
  ficam sem ficha: aparecem na página da província.
- **Síria e Líbano:** uma igreja em cada um, da página de paróquias da Diocese de Jerusalém (j-diocese.org/parishes-2), lida em 31/12/2026.
  Outra página do mesmo site, de 2020, diz que a de Damasco estava fechada; a de paróquias, atualizada em março de 2026, diz que a
  congregação árabe seguiu com culto toda semana, sem dar a hora. A de Damasco é pública e aparece no mapa. Ninguém publica a rua:
  a página de 2020 e o Facebook da igreja dizem só Jaramana, e o ponto é o do lugar no GeoNames, marcado como aproximado. O mapa da
  diocese a põe no centro de Damasco, a uns 7 km. O ponto de Beirute no mapa da diocese é só o centro da cidade: o da
  ficha vem do OpenStreetMap.
- **Jerusalém:** segue a base aberta (país Israel), e a ficha da Catedral de São Jorge diz "East Jerusalem" no bairro.
- **Chipre:** a ilha inteira, com as igrejas dos dois lados.
- **Contornos:** Natural Earth 1:10m. No Equador, os nomes de Napo e Tungurahua vêm trocados na base, e o importador desfaz a troca.

### África, Pacífico, Índia e Paquistão

São 1.995 igrejas em 36 países e territórios, conferidas em 30/12/2026; 12 têm horário, 981 têm clero e 1.037 estão sem ponto.

| Arquivos | Igrejas | De onde vêm |
| --- | --- | --- |
| `ke` | 727 | listas das dioceses de Kitale, Butere, Thika, Kirinyaga, Bondo e Embu; nas outras, base aberta |
| `in` | 473 | listas das dioceses de Kerala Central e Karnataka Central; nas outras, base aberta |
| `pk` | 123 | listas das dioceses de Faisalabad, Peshawar e Hyderabad; as nove de Lahore, Karachi, Sialkot, Multan e Raiwind, de fontes abertas (`unchecked`) |
| `sd` | 3 | notícias de 2026 sobre as igrejas do país |
| `tz` | 194 | listas das dioceses de Kagera, Kondoa, Masasi e Zanzibar; nas outras, base aberta |
| `ng` | 124 | a Diocese de Lagos |
| `gh`, `mw` | 165 | a Diocese de Sekondi, a do Lago Maláui e base aberta |
| `ug`, `zw`, `zm`, `bw`, `mu`, `lr`, `rw`, `na`, `ls`, `ss`, `gm`, `sz`, `bi`, `mg`, `sl`, `ci`, `sn`, `cd`, `sh` | 143 | quase todas da base aberta; Santa Helena, da Wikipédia |
| `fj`, `to`, `ws`, `as`, `gu`, `mp`, `vu`, `sb`, `pg` | 43 | o ciclo de oração da Diocese da Polinésia, os sites das igrejas e base aberta |

- **Muita coisa falta:** na Nigéria, em Uganda, na Índia e na Papua-Nova Guiné só uma ou poucas dioceses publicam uma lista que abra.
- **Regiões:** no Quênia (condados), na Tanzânia, na Nigéria, em Gana, no Maláui, em Uganda, na Zâmbia, no Zimbábue, na Índia e no Paquistão. Em Gana e na
  Tanzânia, o contorno (Natural Earth 1:10m) é de antes das divisões de 2019 e de 2016, e as regiões divididas ficam numa só.
- **Paróquia sem endereço:** a lista só dá o nome do lugar. Se o GeoNames o tem perto das vizinhas do mesmo decanato, o ponto é o dele, marcado
  como aproximado; se não, a ficha leva `unplaced`.
- **Clero:** só o nome e a função. Celular e e-mail de pessoas, que várias listas trazem, ficam de fora.
- **Língua:** as igrejas da Diocese de Kerala Central levam `languages: ["ml"]`, menos quando a lista diz outra.
- **Igreja do Sul da Índia fora da Índia:** 19 congregações da lista da Diocese de Kerala Central, nos arquivos de cada país. Quase todas sem
  endereço; as que a diocese não atualiza desde 2025 levam `unchecked`.
- **Paquistão e Sudão:** são igrejas públicas, e a ficha só traz o que a própria diocese ou a imprensa publica. No Paquistão, a aldeia
  com número (Chak 365/J.B) tem o ponto da aldeia no GeoNames quando ele fica perto da cidade.
- **Nomes de cidade:** o GeoNames traz a transliteração com sinais (Kalyān, ‘Ibrī); nos países do sul da Ásia e do Oriente Médio eles saem.

## Níveis de cada país (`coverage`)

| Nível | O que aparece | Hoje |
| --- | --- | --- |
| 3 | Igrejas, com endereço e horários | Brasil, Portugal, Estados Unidos, Porto Rico, Ilhas Virgens, Canadá, México, Inglaterra, Escócia, País de Gales, Irlanda, Ilha de Man, Jersey, Guernsey, 33 países da Europa e vizinhos, Austrália, Nova Zelândia, África do Sul, Moçambique, Angola, Sri Lanka, Malásia, Singapura, Taiwan, Japão, Coreia do Sul, Hong Kong, Macau, Filipinas, Argentina, Chile, Uruguai, Jamaica, Bermudas, Ilhas Cayman, os 50 da seção "América Latina, Caribe, Ásia, Oriente Médio e Norte da África" e os 36 da seção "África, Pacífico, Índia e Paquistão" |
| 2 | Dioceses, comparadas entre si | Nenhum, por enquanto |
| 1 | A província e o site dela | Os demais |

Para abrir um país no nível 3 basta carregar as igrejas dele e mudar `coverage`.

País com mais de 1.500 igrejas vai resumido ao navegador (`lib/brief.ts`): nome, cidade, posição e
o que o quiz usa. Endereço, contatos e fontes chegam quando a ficha abre
(`/api/diretorio/igreja/<país>/<igreja>`), e o mapa do início leva só os pontos somados. O que se
repete (cidade, diocese, horário) viaja uma vez só (`packCountry`). A Vercel não entrega resposta com
mais de 4,5 MB; assim os Estados Unidos dão 1 MB, a Inglaterra (15 mil igrejas) dá 1,9 MB, e cabem umas
trinta mil igrejas por país.

### Culto que não é toda semana

Metade das igrejas inglesas com horário se reveza com as vizinhas: "1º e 3º domingo". O campo `weeks`
do culto diz as semanas do mês (1 a 5, e -1 para a última). `byDay` e `dayTimes` (`lib/schedule.ts`)
escrevem isso no cartão, `nextService` acha a data certa do próximo, e o mesmo horário em todas as
semanas, com nomes diferentes, conta como de toda semana.

## Perfis de jurisdições e dioceses

Cada resposta (tradição, culto, ordenação, casamento) tem `status`, fontes e nota:

- `published`: conferida por uma pessoa.
- `proposed`: pesquisada nas fontes públicas, mas ainda não conferida. Aparece com o aviso
  "em revisão" no perfil, na lista de jurisdições e no resultado do quiz.
- sem valor: não achamos posição pública. Isso nunca conta como diferença no quiz.

Quando uma pessoa confere o perfil de uma jurisdição, ponha a data em `reviewed` no
`data/jurisdicoes.json`. A carga (`directory.review_profiles`) passa as respostas dela para
`published`, e tirar a data devolve o aviso.

## Perguntas frequentes e Ordo no início

- As perguntas ficam em `home.faqVisit`, `faqFaith`, `faqChurches` (por país; `*` vale para os outros)
  e `faqSite`, em `lib/text/`. Um teste cobra a mesma quantidade em português e em inglês.
- "Quais ordenam mulheres?" e "E o casamento entre pessoas do mesmo sexo?" são montadas em
  `homeFaq` (`lib/seo.ts`) com o que cada jurisdição afirma no banco. Sem perfil conferido, a
  pergunta não aparece.
- O convite do Ordo (`DirOrdoShelf.vue`) mostra a oração da hora no livro escolhido. Os números
  ("30 livros", "9 mil pessoas") vêm de oficio.app e precisam ser atualizados à mão.
- Todo clique num convite do Ordo conta um evento `ordo_click` nas estatísticas da Vercel
  (`composables/trackOrdoClick.ts`), visto em Analytics > Events. `target` diz para onde foi: `web`, `ios`,
  `android` ou `site`. `screen` diz de onde veio, com o mesmo nome da `utm_medium` do link: `inicio`,
  `igreja`, `diocese`, `jurisdicao`, `quiz`, `cidade` (busca sem igreja por perto), `pagina-cidade` e
  `pagina-estado`. A Vercel cobra o evento como uma visita: US$ 0,03 a cada mil.

## Português e inglês

| O quê | Onde fica a tradução |
| --- | --- |
| Textos do site, quiz e formulários | `lib/text/pt.ts` e `lib/text/en.ts` |
| Países, estados, jurisdições, dioceses e perfis | no banco, na mesma linha: `pt` e `en` |
| Respostas da ficha (estilo de culto, casamento, livro, língua) | no banco como código; o nome sai dos textos do site |
| Nome do culto e função do clero ("Holy Eucharist", "Rector", "Estudo bíblico") | no banco como a igreja escreve; `lib/translate.ts` traduz ao mostrar |
| Apresentação que a igreja escreveu | no banco como ela escreveu; `lib/translate.ts` tem a tradução das que já conferimos |

Nome da igreja, endereço e nome das pessoas ficam sempre no original.

O teste `tests/translate.test.ts` falha quando uma ficha nova traz um nome de culto ou uma
função do clero sem tradução. A apresentação nova, sem tradução, aparece no original com o
aviso da língua em que está.

## Cópia pronta de cada país

A Inglaterra tem 15 mil igrejas (14 MB), e o banco leva segundos para juntar tudo; num dia
ruim, até a lista de países demora. Por isso o build guarda uma cópia da lista e de todos os
países (`server/snapshots/`, fora do git, feita por `scripts/sincronizar.ts`), e o site abre
por ela. Se uma cópia falhar quatro vezes, o build para e o site de antes continua no ar.

País com mais de 1.500 igrejas é guardado em partes (`lib/dataset.ts`):

| Arquivo | O que tem |
| --- | --- |
| `ENG.json.gz` | o índice: o país, as dioceses e o resumo de cada igreja, o mesmo que vai ao aparelho |
| `ENG/<condado>.json.gz` | as fichas completas de um estado ou condado |
| `ENG/ids.json.gz` | o id de cada igreja, na ordem do índice, para aplicar o que mudou no banco |

Uma página é montada com o índice e completada só com as partes das igrejas que ela mostra
(`completePage`, em `lib/page.ts`); o servidor guarda as seis partes usadas por último. País
pequeno é um arquivo só. `tests/dataset.test.ts` confere que a página sai igual à montada com
o país inteiro.

O servidor compara a versão da cópia com a do banco (`version`, em `directory_countries`). Se algo
mudou, `directory_country_changes` devolve só as igrejas novas, corrigidas ou retiradas desde
a cópia. Uma página espera por isso no máximo 0,7 segundo (`copyWhenSlow`, em
`lib/snapshot.ts`): com o banco lento ou fora do ar ela sai com a cópia, e o que chegar
depois vale para a próxima. Nos 15 segundos depois de uma correção no painel a página espera o banco, para
a cópia não trazer o erro de volta; só a lista de países pode sair da última que o banco deu, ou da
do build, e aí o país pergunta direto o que mudou. O registro da Vercel diz quando o banco foi usado, para quantas
igrejas e em quantos milissegundos.

A carga das fichas no banco guarda, no cache do build (`node_modules/.cache/diretorio`), o
que já enviou: arquivo de fichas que não mudou não é enviado de novo. `DIRETORIO_CARGA=tudo`
envia tudo. Na prévia nada é carregado, mas as cópias são feitas.

No aparelho, escolher o país já encontra a página pronta: ela é pedida quando a lista abre.

## Peso das páginas

O que mantém as páginas leves, para não desfazer sem querer:

- Um plugin roda em todas as páginas do site. O do diretório (`plugins/directory-navigation.client.ts`)
  só baixa `client/navigation.ts` quando alguém entra em `/igrejas` ou `/churches`. Firebase
  (portal do Ordo) e Supabase (painel) também só são baixados por quem entra neles.
- Cada página traz só os textos da sua língua: `pages/igrejas` registra `pt` e `pages/churches`
  registra `en` (`provideText`). Quem precisa da outra língua no navegador usa `loadText`.
- O país inteiro (`/api/diretorio/pais/XX`) vai ao aparelho quando ele fica à toa; o de um
  país grande, só depois do primeiro toque ou rolagem (`client/idle.ts`), porque quase todo
  acesso é de robô, que não mexe na página.
- As ruas do mapa (`client/streets.ts`, MapLibre) só são baixadas quando o mapa está à vista e perto
  (zoom 7,5 ou mais). Quem vê o país inteiro, ou só a lista no celular, não baixa nada disso.
- As fontes ficam no próprio site (`public/fontes`, `public/diretorio/fontes`), sem `preload`:
  medido, o `preload` disputa a banda com o CSS e atrasa o primeiro desenho.
- O CSS vem em arquivo (`features.inlineStyles: false`), e não repetido dentro de cada HTML:
  cada página guardada na Vercel fica com um quinto do tamanho.
- As estatísticas (Google Analytics) entram depois que a página carregou.

Para medir: `pnpm nuxi analyze` mostra o que há em cada arquivo de código.

## Mapa da busca

`DirMap.vue` desenha os contornos dos estados e os pontos. De perto, as ruas, os bairros e os rios
entram por baixo, nas cores do site: dados do OpenStreetMap, servidos pelo OpenFreeMap (grátis, sem
chave e sem limite de acessos, mas sem garantia de estar no ar). Se ele falhar, o desenho dos estados
continua. O crédito ao OpenStreetMap e ao OpenMapTiles na barra do mapa é obrigatório.

Os gestos são todos do `DirMap`; o mapa de ruas só acompanha (`follow`). A escala dos dois é acertada
por `MAP_ASPECT`, `streetZoom` e `unproject`, em `lib/geo.ts`. O nome da igreja e a jurisdição
aparecem a partir do zoom 9 e nunca cobrem um ponto (`lib/map-labels.ts`); o lugar deles é reservado
no mapa de ruas, para um nome de rua não sair por cima.

## Logos das jurisdições e das dioceses

Ficam em `public/diretorio/logos/<slug>.webp` (até 192 px, sem sobra em volta), com o nome
na lista de `lib/logos.ts` e a origem em `data/logos.json`; um teste confere os três. Só
entra o logo que a própria igreja usa no site dela ou que ela mandou. Quem não tem aparece com a sigla. São
marcas de cada igreja, usadas só para reconhecê-la: se uma pedir, basta tirar da lista.

## Endereços

Os brasileiros são os mesmos de antes, para não perder o que o Google já indexou. Quem monta
e lê todos é `lib/routes.ts`; um endereço antigo ou torto recebe um 301 para o certo.
`/sitemap-diretorio.xml` aponta para `/sitemap-diretorio/1.xml`, `2.xml`…, com 2.000 páginas cada um,
nos dois idiomas.

O cache da borda (`isr`) ignora a query: por isso só a busca lê a query, e no navegador.

### Um domínio por língua

Em produção o inglês fica em `findanglican.com` e o português em `caminhoanglicano.com.br`, no mesmo
projeto da Vercel (`directorySites` em `layers/diretorio/nuxt.config.ts`). Nas prévias as duas línguas
ficam no mesmo endereço. Cada domínio manda ao outro o que não é seu, ainda na borda (`domainRoutes`
em `lib/entry.ts`): `/churches` no Caminho Anglicano vai para o Find Anglican, e lá só ficam a busca
em inglês, os arquivos e a API. Páginas abertas com `www.caminhoanglicano.com.br` vão para o endereço sem
`www`; arquivos, API e `.well-known` continuam respondendo nos dois.

### Entrada

Só a entrada procura o país e a língua da pessoa. Página de igreja, cidade, diocese ou jurisdição
abre exatamente o que o link mostra. O que a pessoa escolheu à mão fica guardado (`rememberCountry`
e `rememberLanguage`) e vale mais que a detecção.

| Endereço | O que faz |
| --- | --- |
| `findanglican.com/` | O servidor leva ao país da conexão e à língua do navegador (`server/middleware/entrada.ts`). Sem o país no site, vale o padrão da língua |
| `/igrejas` e `/churches` | A página é a mesma para todos, em cache. Um passo no começo dela (`entryScript`) leva ao país escolhido ou ao do fuso do aparelho. Buscadores e prévias de link ficam onde estão |
| `caminhoanglicano.com.br/` | Continua sendo o portal |

Para testar a primeira linha numa prévia, abra `/entrada`.

## Buscadores e assistentes de IA

`lib/seo.ts` escreve título, descrição e dados estruturados de cada página, e `lib/about.ts`, as
perguntas e respostas de cidade, estado, diocese e jurisdição, sempre com o que está no banco. As
perguntas que vão no JSON-LD são as mesmas que aparecem na tela (`DirQuestions`): nunca pôr no
JSON-LD algo que a pessoa não vê. `/llms.txt` (`lib/llms.ts`) resume o site para assistentes.

## Avisos de erro e cadastros

Todo dado tem um "Está errado?" ao lado. Quem avisa diz como é o certo e como sabe: sem isso a
equipe não tem o que corrigir, e nem o formulário nem o servidor aceitam. As perguntas de cada campo
e motivo saem de `questionsFor`, em `lib/report.ts`; nas posições são as opções do quiz. Quem viu o
erro mas não sabe o certo conta o que viu (`clue`).

Dá para corrigir vários campos da mesma página e enviar tudo de uma vez ("Corrigir mais alguma
coisa"); como a pessoa sabe é perguntado uma vez só. O pedido leva `{ reports: [...] }`, o servidor
grava um aviso por correção e manda uma mensagem só no Telegram. Fechar com correções por enviar
avisa antes de perdê-las.

O aviso vai para `/api/submissions/report` e o cadastro para `/api/submissions/church`, no
localizador. Cada aviso fica em `bulk_church_submissions` duas vezes: como texto, em `bulk_data`, e
como dados, em `details` (`reportDetails`, em `layers/localizador/server/utils/churchReport.ts`),
com os códigos das respostas, para o painel aplicar a correção. As mensagens do Telegram ficam em
`layers/admin/server/utils/telegram.ts`.

Toda correção do painel fica com `origin = 'panel'` e pode ser desfeita (`directory.panel_events`).
Em produção, criar, alterar ou desfazer uma ficha dispara a revalidação no servidor com
`event.waitUntil`. A Vercel recebe o pedido para as duas páginas, as duas respostas de navegação,
a ficha da API e o país. Ao mudar de jurisdição pelo editor, os endereços antigos também entram.
Falhas aparecem nos logs e a operação pode ser repetida pelo administrador (layers/admin/README.md).

O primeiro acesso após sete dias pede a revalidação das páginas internas, inclusive das listas
e jurisdições. Isso cobre importações fora do painel e falhas de atualização. As entradas
`/igrejas` e `/churches` e os sitemaps mantêm 24 horas. A API `/api/diretorio/**` mantém dez minutos.
A primeira resposta após o vencimento ainda pode trazer a cópia anterior.

A ficha leva os dados da própria igreja e só os campos necessários para mostrar as vizinhas.
O navegador carrega o país antes de abrir uma delas. Os horários recorrentes ficam no HTML e
no JSON-LD. O navegador calcula o próximo culto, a data e a oração da hora ao montar a tela.

## Páginas sobre o site

Sobre os dados, política editorial, correções e termos valem para qualquer país: o endereço que
vai para o Google é um só, sem o país (`globalPaths` em `lib/routes.ts`). Os textos ficam em
`lib/info/pt.ts` e `lib/info/en.ts`, com a mesma forma; ao mudar algum, troque também a data em
`INFO_UPDATED`. O que está ali são promessas: mudou o que o site coleta ou publica, mude o texto.

O formulário de correções usa o mesmo caminho dos avisos de erro e chega ao painel como
"Pedido: ...". O aviso curto (`DirDataNotice`) aparece nas igrejas, jurisdições e no quiz.

## Voltar atrás

Tirar `./layers/diretorio` do `extends` em `nuxt.config.ts` e `buildCommand` do
`vercel.json`. As páginas antigas de `/igrejas` continuam no repositório e voltam a
responder; as tabelas do schema `directory` podem ficar, porque nada do site antigo as lê.
