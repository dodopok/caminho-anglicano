import { answersOf, cityLabel, dioceseFullName, organizationName, organizationShort, regionName, type Directory, type Item } from './directory'
import { distanceKm, distanceLabel } from './geo'
import { bookFor, bookName } from './ordo'
import type { PageData } from './page'
import { inCity } from './portuguese'
import { byDay, dayTimes, hourOf, joinTimes, worshipServices } from './schedule'
import { countryIn } from './search'
import { textFor, type Pair } from './text'
import type { Answers, Lang, Organization } from './types'

/**
 * O que cada página de cidade, estado, diocese e jurisdição responde logo de cara, e as
 * perguntas que as pessoas fazem ao Google e às IAs. Tudo sai dos dados do diretório: onde
 * falta o dado, a pergunta não aparece. O mesmo texto vai na tela e no JSON-LD (`lib/seo.ts`).
 */
export interface About {
  lead: string
  /** Para o Google: o mesmo começo, em até 158 letras. */
  description?: string
  questions: Pair[]
}

type Count = [name: string, total: number]

const MANY_CHURCHES = 10
const MANY_PLACES = 15

/** Artigos dos estados em português; quem não está aqui leva "em". */
const WITH_O =
  /^(acre|bengo|bié|cuando|cuanza|cunene|huambo|moxico|namibe|niassa|uíge|zaire|amapá|amazonas|ceará|distrito|espírito santo|maranhão|pará|paraná|piauí|rio|tocantins|alasca|alabama|arizona|arkansas|colorado|havaí|kansas|kentucky|maine|mississippi|missouri|novo méxico|tennessee|texas|yukon|quebeque|novo brunswick|território|condado|cabo|estado|noroeste|norte|vale of|valle|meta$|chocó|quindío|tolima|atlántico|artibonite|copperbelt|delta$|guzerate|himachal|jammu|kilimanjaro|punjab|rajastão|país|centro|grande leste)/i
const WITH_A =
  /^(bahia|paraíba|califórnia|carolina|colúmbia|dakota|flórida|geórgia|luisiana|pensilvânia|virgínia|nova escócia|ilha|austrália|tasmânia|cornualha|grande(?! leste)|baixa califórnia|costa oeste|andaluzia|auvérnia|borgonha|bretanha|cantábria|catalunha|comunidade|córsega|estremadura|galiza|normandia|nova aquitânia|occitânia|provença|cidade d|província|região|alta região|bengala|huíla|lunda|zambézia)/i
const REGION_WITH_THE =
  /^(district|northwest territories|northern territory|australian capital|(eastern|western|northern) cape|free state|north west$|state of|vale of|bay of plenty|west coast|chatham islands|west midlands|east riding|scottish borders|canary|balearic|basque|valencian|community of|new territories|bay islands|riau islands|andaman|copperbelt|federal capital|midlands$)| region$/i

const preposition = (name: string, lang: Lang) => {
  if (lang === 'en')
    return /^isle of/i.test(name)
      ? 'on the'
      : /^((hong kong|prince edward|long|cat|crooked) island|new providence|grand bahama)$/i.test(name)
        ? 'on'
        : REGION_WITH_THE.test(name)
          ? 'in the'
          : 'in'
  if (/^(novos territórios|territórios|altos)/i.test(name)) return 'nos'
  if (/^(ilhas|astúrias|molucas|laquedivas)/i.test(name)) return 'nas'
  // "Pará" e "Paraná" levam "no"; "Paraíba", "na".
  return WITH_A.test(name) ? 'na' : WITH_O.test(name) ? 'no' : 'em'
}

export interface Place {
  region?: string
  city?: string
}

/** Na Grande Londres, onde se diz "cidade" são os distritos (Camden, Croydon). No interior da Argentina, a fonte só diz o departamento. */
export const boroughWords = (text: string, { region }: Place, directory?: Directory) =>
  region === 'London'
    ? text
        .replace(/\bas (\d+) cidades/, 'os $1 distritos')
        .replace('Quais cidades', 'Quais distritos')
        .replace(/cidades/, 'distritos')
        .replace(/Cidades/, 'Distritos')
        .replace('por cidade', 'por distrito')
        .replace(/towns and cities/, 'boroughs')
        .replace(/Towns and cities/, 'Boroughs')
        .replace('by city', 'by borough')
    : directory?.items.some((item) => item.kind === 'church' && item.anywhere && item.region === region)
      ? text
          .replace(/cidade(s?)/, 'localidade$1')
          .replace('Cidades', 'Localidades')
          .replace(/towns and cities/, 'places')
          .replace(/Towns and cities/, 'Places')
          .replace('by city', 'by place')
      : text

/** "Recife, PE" ou "Bahia". */
export const placeName = ({ region, city }: Place, directory: Directory, lang: Lang) =>
  city ? cityLabel({ city, region }, directory, '') : regionName(directory, region, lang)

/** "Região Oriental", "Western Province", "Nord": vários países têm uma, e sozinha ela não diz qual. */
const COMPASS_REGION =
  /^(alta )?(região|província) (central|metropolitana|centro|(do )?nor|(do )?sul|leste|oeste|oriental|ocidental|meridional)|^(upper |north )?(central|(north|south)?[- ]?(north|south|east|west)(ern)?) (region|province)$|^(centre|nord|sud|est|ouest)([- ](est|ouest))?$/i

/** "em Recife, PE", "na Bahia", "in Florida", "na Região Oriental, Gana". */
export function placeIn(place: Place, directory: Directory, lang: Lang): string {
  const label = placeName(place, directory, lang)
  if (place.city || /^Cidade d/.test(label)) return lang === 'pt' ? inCity(label) : `in ${label}`
  return `${preposition(label, lang)} ${label}${COMPASS_REGION.test(label) ? `, ${directory.country.names[lang]}` : ''}`
}

/** As igrejas (ou dioceses) da página de um lugar, sem as vizinhas que vão junto. */
export const itemsIn = ({ region, city }: Place, directory: Directory): Item[] =>
  directory.items.filter((item) => (!region || item.regions.includes(region)) && (!city || item.city === city))

/**
 * Nos Estados Unidos e na Escócia muita gente procura por "Episcopal church", e é o nome
 * certo da província da Comunhão ali. No Brasil há "episcopal" no nome de igrejas bem
 * diferentes: ali vale "anglicana".
 */
const isEpiscopal = (slug: string, directory: Directory) => {
  const organization = directory.organizations.get(slug)
  return directory.country.code !== 'BR' && organization?.family === 'communion' && /episcopal/i.test(organization.names.en)
}

/** "Anglican church", "Episcopal church": o que esta igreja é, para título e descrição. */
export function churchKind(item: Item, directory: Directory, lang: Lang): string {
  const episcopal = isEpiscopal(item.organization, directory)
  if (lang === 'en') return episcopal ? 'Episcopal church' : 'Anglican church'
  return episcopal ? 'Igreja episcopal' : 'Igreja anglicana'
}

/** "Anglican and Episcopal churches", sem o número. */
export function churchesKind(items: Item[], directory: Directory, lang: Lang): string {
  const episcopal = items.some((item) => isEpiscopal(item.organization, directory))
  if (lang === 'en') return episcopal ? 'Anglican and Episcopal churches' : 'Anglican churches'
  return episcopal ? 'Igrejas anglicanas e episcopais' : 'Igrejas anglicanas'
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
/** Em inglês "Anglican" fica sempre com maiúscula. */
const inSentence = (text: string, lang: Lang) => (lang === 'pt' ? lowerFirst(text) : text)
const number = (value: number, lang: Lang) => value.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en')

/** "28 Anglican and Episcopal churches", "1 igreja anglicana". */
export function countChurches(items: Item[], directory: Directory, lang: Lang): string {
  const kind = items.length === 1 ? churchKind(items[0]!, directory, lang) : churchesKind(items, directory, lang)
  return `${number(items.length, lang)} ${inSentence(kind, lang)}`
}

function tally(values: string[]): Count[] {
  const totals = new Map<string, number>()
  for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1)
  return [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

/** "Recife (27), Olinda (9) e Jaboatão (8)"; além do limite, "e mais 12". Sem `single`, quem tem uma só vai sem número. */
function listCounts(counts: Count[], lang: Lang, limit = MANY_PLACES, single = true): string {
  const shown = counts.slice(0, limit).map(([name, total]) => (single || total > 1 ? `${name} (${number(total, lang)})` : name))
  return joinList(counts.length > limit ? [...shown, lang === 'pt' ? `mais ${counts.length - limit}` : `${counts.length - limit} more`] : shown, lang)
}

const joinList = (parts: string[], lang: Lang) =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${textFor(lang).common.and}${parts.at(-1)}` : (parts[0] ?? '')

/** "Anglican Church in North America (ACNA)". */
export function organizationFull(organization: Organization | undefined, lang: Lang): string {
  const name = organizationName(organization, lang)
  const { acronym } = organization ?? {}
  return acronym && acronym !== name && !name.includes(`(${acronym})`) ? `${name} (${acronym})` : name
}

const byOrganization = (items: Item[], directory: Directory, lang: Lang): Count[] =>
  tally(items.map((item) => item.organization))
    .sort((a, b) => Number(isLoose(a[0], directory)) - Number(isLoose(b[0], directory)))
    .map(([slug, total]) => [nameInList(slug, directory, lang), total])

/** "Independente" e "não confirmada" não são uma jurisdição: vão no fim da lista. */
const isLoose = (slug: string, directory: Directory) =>
  Boolean(directory.organizations.get(slug)?.independent || directory.organizations.get(slug)?.unconfirmed)
const nameInList = (slug: string, directory: Directory, lang: Lang) => {
  const name = organizationName(directory.organizations.get(slug), lang)
  return isLoose(slug, directory) ? lowerFirst(name) : name
}

const isTimed = (item: Item) => !item.closed && worshipServices(item).length > 0
/** Só prometemos horário de culto onde ao menos uma igreja tem. */
export const someTimed = (items: Item[]) => items.some(isTimed)
/** Os horários de domingo: os de toda semana e, nas igrejas que se revezam com as vizinhas, os de alguns domingos. */
const sundays = (item: Item) => (item.closed ? [] : byDay(item).filter((entry) => entry.day === 0))

/** Os horários de domingo: igreja por igreja numa cidade, e os mais comuns num estado. */
function sundayQuestion(items: Item[], where: string, kind: string, directory: Directory, lang: Lang, listed: boolean): Pair[] {
  const t = textFor(lang)
  const timed = items
    .map((item) => {
      const entries = sundays(item)
      return { item, entries, times: [...new Set(entries.flatMap((entry) => entry.times))].sort() }
    })
    .filter((entry) => entry.times.length)
  if (!timed.length) return []
  const question = lang === 'pt' ? `Que horas são os cultos de domingo nas ${lowerFirst(kind)} ${where}?` : `What time are Sunday services at ${kind} ${where}?`
  const advice =
    lang === 'pt'
      ? 'Confirme com a igreja antes de ir: feriados e férias mudam os horários.'
      : 'Check with the church before you go: holidays and summer change the times.'
  if (listed) {
    const lines = [...timed]
      .sort((a, b) => hourOf(a.times[0]!) - hourOf(b.times[0]!) || a.item.name.localeCompare(b.item.name))
      .slice(0, MANY_CHURCHES)
      .map(({ item, entries }) => `${item.name}: ${entries.map((entry) => (entry.weeks ? dayTimes(entry, t) : joinTimes(entry.times, t))).join('; ')}`)
    const rest = timed.length - lines.length
    if (rest) lines.push(lang === 'pt' ? `E mais ${rest} nesta página.` : `And ${rest} more on this page.`)
    return [[question, [...lines, advice].join('\n')]]
  }
  const common = tally(timed.flatMap((entry) => entry.times)).slice(0, 3)
  const known =
    lang === 'pt'
      ? `Os horários mais comuns são ${listCounts(
          common.map(([time, total]) => [t.common.clock(time), total]),
          lang,
        )}. Sabemos o horário de domingo de ${number(timed.length, lang)} das ${number(items.length, lang)} igrejas.`
      : `The most common times are ${listCounts(
          common.map(([time, total]) => [t.common.clock(time), total]),
          lang,
        )}. We know the Sunday times of ${number(timed.length, lang)} of the ${number(items.length, lang)} churches.`
  return [[question, `${known} ${advice}`]]
}

/** Cidade ou estado, com igrejas ou, onde ainda não há igrejas, com dioceses. */
export function aboutPlace(place: Place, directory: Directory, lang: Lang): About {
  const pt = lang === 'pt'
  const items = itemsIn(place, directory)
  const where = placeIn(place, directory, lang)
  const label = placeName(place, directory, lang)
  const first = items[0]
  if (!first) return { lead: '', questions: [] }

  if (directory.byDiocese) {
    const names = items.map((item) => dioceseFullName(item.name, lang))
    const count = textFor(lang).common.dioceses(items.length)
    const lead = pt
      ? `${items.length === 1 ? 'Uma diocese anglicana atende' : `${items.length} dioceses anglicanas atendem`} ${label}: ${joinList(names, lang)}.`
      : `${items.length === 1 ? 'One Anglican diocese serves' : `${count.replace('dioceses', 'Anglican dioceses')} serve`} ${label}: ${joinList(names, lang)}.`
    return { lead, questions: [] }
  }

  const kind = churchesKind(items, directory, lang)
  const count = countChurches(items, directory, lang)
  const organizations = byOrganization(items, directory, lang)
  const timed = items.filter(isTimed).length
  const cities = tally(items.flatMap((item) => item.city ?? []))
  const one = items.length === 1

  const lead = [
    pt ? `Há ${count} ${where}` : `There ${one ? 'is' : 'are'} ${count} ${where}`,
    !place.city && cities.length > 1
      ? boroughWords(pt ? `, em ${number(cities.length, lang)} cidades` : `, across ${number(cities.length, lang)} towns and cities`, place, directory)
      : '',
    one ? `: ${first.name} (${organizations[0]![0]}).` : `: ${listCounts(organizations, lang, 6)}.`,
    timed && !one
      ? pt
        ? ` Temos o horário de culto de ${timed === items.length ? 'todas' : `${timed === 1 ? 'uma' : number(timed, lang)} delas`}.`
        : ` We list service times for ${timed === items.length ? 'all of them' : `${number(timed, lang)} of them`}.`
      : '',
  ].join('')

  const questions = sundayQuestion(items, where, kind, directory, lang, Boolean(place.city))

  if (!place.city && cities.length > 1) {
    questions.push([
      boroughWords(pt ? `Quais cidades têm igrejas anglicanas ${where}?` : `Which towns and cities ${where} have ${kind}?`, place, directory),
      `${listCounts(cities, lang, MANY_PLACES, false)}.`,
    ])
  }

  const episcopal = items.filter((item) => isEpiscopal(item.organization, directory))
  if (!pt && episcopal.length && episcopal.length < items.length) {
    const names = episcopal.map((item) => item.name)
    questions.push([
      `Are there Episcopal churches ${where}?`,
      place.city
        ? `Yes, ${episcopal.length}: ${joinList(names.length > MANY_CHURCHES ? [...names.slice(0, MANY_CHURCHES), `${names.length - MANY_CHURCHES} more`] : names, lang)}.`
        : `Yes, ${number(episcopal.length, lang)} of the ${number(items.length, lang)} churches on this page are Episcopal.`,
    ])
  }

  if (new Set(items.filter((item) => !isLoose(item.organization, directory)).map((item) => item.organization)).size > 1) {
    questions.push([
      pt ? `Que jurisdições anglicanas têm igrejas ${where}?` : `Which Anglican church bodies have churches ${where}?`,
      `${listCounts(organizations, lang, 30)}. ${pt ? 'Cada jurisdição tem seus próprios bispos.' : 'Each church body has its own bishops.'}`,
    ])
  }

  if (place.city) {
    const around = directory.items
      .filter((item) => !items.includes(item) && !item.closed && item.city && item.city !== place.city)
      .map((item) => ({ item, distance: distanceKm(first, item) }))
      .filter((entry) => entry.distance <= 100)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 5)
    if (around.length) {
      const list = around.map(
        ({ item, distance }) => `${item.name}, ${cityLabel(item, directory, '')} (${distanceLabel(distance, lang, directory.country.miles)})`,
      )
      questions.push([
        pt ? `Há igrejas anglicanas perto de ${label}?` : `Are there churches near ${label}?`,
        `${pt ? 'As mais próximas em outras cidades' : 'The closest in other towns'}: ${list.join('; ')}.`,
      ])
    }
  }
  const bodies = tally(
    items.filter((item) => !isLoose(item.organization, directory)).map((item) => organizationShort(directory.organizations.get(item.organization), lang)),
  )
  const details = someTimed(items)
    ? pt
      ? 'com endereço, mapa e horário de culto'
      : 'with addresses, map and service times'
    : pt
      ? 'com endereço, mapa e contato'
      : 'with addresses, map and contacts'
  const description = `${count.charAt(0).toUpperCase() + count.slice(1)} ${where}, ${details}. ${listCounts(bodies, lang, 5)}.`
  return { lead, description, questions }
}

/** "The Diocese of Florida", "A Diocese do Recife". */
export function withArticle(name: string, lang: Lang): string {
  if (lang === 'en') return /^the /i.test(name) || !/(dioces|district|region|convocation|territory)/i.test(name) ? name : `The ${name}`
  return /^distrito/i.test(name) ? `O ${name}` : /^(arqui)?diocese|^região/i.test(name) ? `A ${name}` : name
}

/** De onde veio a resposta e se alguém já conferiu. */
function proof(answer: Answers['ordination'] | Answers['marriage'], lang: Lang): string {
  const source = answer?.sources?.[0]
  const host = source?.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
  const pt = lang === 'pt'
  return [
    host && !host.startsWith('xn--') ? `${pt ? 'Fonte' : 'Source'}: ${host}.` : '',
    answer?.status === 'proposed' ? (pt ? 'Resposta ainda em revisão.' : 'This answer is still under review.') : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** O começo da resposta; a frase da posição vem depois. */
const ORDAINS: Record<Lang, Record<string, string>> = {
  pt: { all: 'Sim.', priests: 'Sim, em parte.', deacons: 'Só em parte.', men: 'Não.' },
  en: { all: 'Yes.', priests: 'Yes, in part.', deacons: 'Only in part.', men: 'No.' },
}

/** Ordenação de mulheres e casamento, com o que a jurisdição ou a diocese afirma em público. */
function positionQuestions(who: string, answers: Answers, lang: Lang): Pair[] {
  const t = textFor(lang)
  const pt = lang === 'pt'
  const ordination = answers.ordination?.value
  const marriage = answers.marriage?.value
  const questions: Pair[] = []
  if (ordination) {
    questions.push([
      pt ? `${who} ordena mulheres?` : `Does ${who} ordain women?`,
      [ORDAINS[lang][ordination], (t.ordinationSentences as Record<string, string>)[ordination], proof(answers.ordination, lang)].filter(Boolean).join(' '),
    ])
  }
  if (marriage) {
    questions.push([
      pt ? `O que ${lowerFirst(who)} diz sobre o casamento?` : `What does ${who} say about marriage?`,
      [(t.marriageSentences as Record<string, string>)[marriage], proof(answers.marriage, lang)].filter(Boolean).join(' '),
    ])
  }
  return questions
}

export function aboutDiocese(item: Item, directory: Directory, lang: Lang): About {
  const pt = lang === 'pt'
  const t = textFor(lang)
  const organization = directory.organizations.get(item.organization)
  const name = dioceseFullName(item.name, lang)
  const who = withArticle(name, lang)
  const body = organizationName(organization, lang)
  const churches = directory.byDiocese ? [] : directory.items.filter((entry) => entry.church?.diocese === item.slug)
  const cities = tally(churches.flatMap((entry) => (entry.city ? cityLabel(entry, directory, '') : [])))
  const placeWords = (text: string) => boroughWords(text, { region: churches.find((entry) => entry.anywhere)?.region }, directory)
  const territory = item.regions.map((code) => regionName(directory, code, lang))
  const see = item.city ? (pt ? ` A sede fica em ${cityLabel(item, directory, '')}.` : ` Its see is in ${cityLabel(item, directory, '')}.`) : ''
  // Um nome como "Diocese Anglicana do Recife" já diz que a diocese é dela mesma.
  const own = body && body !== name ? ` (${body})` : ''

  // A que tem igrejas em mais de um país mostra aqui só as deste.
  const here = item.diocese?.countries ? countryIn(directory, lang) : pt ? 'neste diretório' : 'in this directory'
  const lead = churches.length
    ? pt
      ? `${who}${own} tem ${t.common.churches(churches.length)} ${here}${cities.length > 1 ? placeWords(`, em ${cities.length} cidades`) : ''}.${see}`
      : `${who}${own} has ${t.common.churches(churches.length)} ${here}${cities.length > 1 ? placeWords(`, in ${cities.length} towns and cities`) : ''}.${see}`
    : territory.length && !item.anywhere
      ? pt
        ? `${who}${own} atende ${joinList(territory, lang)}.${see}`
        : `${who}${own} covers ${joinList(territory, lang)}.${see}`
      : `${who}${own}.${see}`

  const questions: Pair[] = []
  if (cities.length > 1) {
    questions.push([
      pt ? placeWords(`Em que cidades ${lowerFirst(who)} tem igrejas?`) : `Where does ${lowerThe(who)} have churches?`,
      `${listCounts(cities, lang, MANY_PLACES, false)}.`,
    ])
  }
  if (own) {
    questions.push([
      pt ? `De que igreja ${lowerFirst(who)} faz parte?` : `Which church is ${lowerThe(who)} part of?`,
      `${organizationFull(organization, lang)}. ${organization?.descriptions?.[lang] ?? (organization?.family ? `${t.families[organization.family]}.` : '')}`.trim(),
    ])
  }
  questions.push(...positionQuestions(pt ? who : lowerThe(who), answersOf(item, directory), lang))
  return { lead, questions }
}

/** "the Diocese of Florida" no meio da frase. */
const lowerThe = (name: string) => name.replace(/^The /, 'the ')

/** "a Igreja Anglicana no Brasil (IAB)", "the Anglican Church in North America (ACNA)". */
function organizationWho(organization: Organization, lang: Lang): string {
  const full = organizationFull(organization, lang)
  if (lang === 'pt') return /^(igreja|rede|diocese|comunhão|província|convocação|comunidade)/i.test(full) ? `A ${full}` : full
  if (/^(the|igreja|rede|diocese anglicana)\b/i.test(full)) return lowerThe(full)
  return /(church|diocese|network|province|convocation|communion|fellowship)/i.test(full) ? `the ${full}` : full
}

export function aboutOrganization(organization: Organization, page: Pick<PageData, 'regionCounts'>, directory: Directory, lang: Lang): About {
  const pt = lang === 'pt'
  const t = textFor(lang)
  const total = directory.totals.byOrganization[organization.slug] ?? 0
  if (organization.independent || organization.unconfirmed) return { lead: '', questions: [] }
  const who = organizationWho(organization, lang)
  const place = countryIn(directory, lang)
  const own = directory.items.filter((item) => item.organization === organization.slug)
  const regions: Count[] = (page.regionCounts ?? tally(own.flatMap((item) => item.regions)))
    .map(([code, count]): Count => [regionName(directory, code, lang), count])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const count = directory.byDiocese ? t.common.dioceses(total) : t.common.churches(total)
  const questions: Pair[] = []
  if (total) {
    const spread =
      regions.length > 1 ? (pt ? ` Onde há mais: ${listCounts(regions, lang, 8)}.` : ` Where there are most: ${listCounts(regions, lang, 8)}.`) : ''
    questions.push([
      directory.byDiocese
        ? pt
          ? `Quantas dioceses ${lowerFirst(who)} tem ${place}?`
          : `How many dioceses does ${who} have ${place}?`
        : pt
          ? `Quantas igrejas ${lowerFirst(who)} tem ${place}?`
          : `How many churches does ${who} have ${place}?`,
      `${count} ${pt ? 'neste diretório' : 'in this directory'}.${spread}`,
    ])
  }
  questions.push(...positionQuestions(who, organization.answers ?? {}, lang))
  const book = bookFor(directory, organization.slug)
  if (book?.fit === 0) {
    const language = t.ordo.languages[book.book.language]
    questions.push([
      pt ? `Que livro de oração ${lowerFirst(who)} usa?` : `Which prayer book does ${who} use?`,
      `${bookName(book.book, lang)}${language ? `, ${language}` : ''}. ${pt ? 'Dá para orar com ele no Ordo, de graça.' : 'You can pray from it in Ordo, free of charge.'}`,
    ])
  }
  const lead = total ? `${count} ${place}.` : ''
  return { lead, questions }
}
