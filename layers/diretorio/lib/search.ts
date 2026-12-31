import type { City, CityRow, Lang, Marriage, Tradition } from './types'
import {
  answersOf,
  cityAliases,
  cityLabel,
  cityName,
  organizationName,
  organizationShort,
  regionAfter,
  regionName,
  type Directory,
  type Item,
} from './directory'
import { distanceKm, type Point } from './geo'
import { hasWords, normalize } from './normalize'
import { hourOf, nowIn, periodOf, worshipServices, type Period } from './schedule'
import { SPANISH_REGION_WORDS, spanishRegionWord, withPlace } from './spanish'
import type { Text } from './text'

/* ---------- filtros ---------- */

export interface Place extends Point {
  name: string
  region: string
  /** Quantas igrejas o diretório tem nesta cidade. */
  churches?: number
  postalCode?: boolean
}

export interface Filters {
  place: Place | null
  region: string | null
  /** Nas listas, basta a igreja ter uma das escolhas: ACNA ou ACC ou APA. */
  days: number[]
  periods: Period[]
  organizations: string[]
  traditions: Tradition[]
  women: 'yes' | 'no' | null
  marriages: Marriage[]
  english: boolean
  withTimes: boolean
  saved: boolean
  text: string
}

export const emptyFilters = (over: Partial<Filters> = {}): Filters => ({
  place: null,
  region: null,
  days: [],
  periods: [],
  organizations: [],
  traditions: [],
  women: null,
  marriages: [],
  english: false,
  withTimes: false,
  saved: false,
  text: '',
  ...over,
})

export const hasFilters = (filters: Filters) =>
  Boolean(
    filters.days.length ||
    filters.periods.length ||
    filters.organizations.length ||
    filters.traditions.length ||
    filters.women ||
    filters.marriages.length ||
    filters.english ||
    filters.withTimes ||
    filters.saved ||
    filters.region ||
    filters.text,
  )

/** Liga ou desliga uma escolha, sem mexer nas outras. */
export const toggled = <T>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((other) => other !== value) : [...list, value])

export function matches(item: Item, filters: Filters, directory: Directory, saved: ReadonlySet<string>): boolean {
  if (filters.region && !item.regions.includes(filters.region)) return false
  if (filters.organizations.length && !filters.organizations.includes(item.organization)) return false
  if (filters.english && !item.english) return false
  if (filters.saved && !saved.has(item.key)) return false
  if (filters.traditions.length || filters.women || filters.marriages.length) {
    const answers = answersOf(item, directory)
    if (filters.traditions.length && !answers.tradition?.value?.flat().some((value) => filters.traditions.includes(value))) return false
    const ordination = answers.ordination?.value
    if (filters.women === 'yes' && ordination !== 'all' && ordination !== 'priests') return false
    if (filters.women === 'no' && ordination !== 'deacons' && ordination !== 'men') return false
    if (filters.marriages.length && !filters.marriages.some((value) => value === answers.marriage?.value)) return false
  }
  if (filters.withTimes && !item.services.length) return false
  if (filters.days.length || filters.periods.length) {
    const fits = worshipServices(item).some(
      (service) =>
        (!filters.days.length || filters.days.includes(service.day)) && (!filters.periods.length || filters.periods.includes(periodOf(service.time))),
    )
    if (!fits) return false
  }
  if (filters.text && !hasWords(item.haystack, filters.text)) return false
  return true
}

export interface Result {
  item: Item
  /** Distância até o lugar buscado; `null` sem lugar, ou para quem não tem sede no mapa. */
  distance: number | null
}

/** O nome tem todas as palavras escritas, e não só o endereço ou a cidade. */
const namedLike = (item: Item, text: string) => hasWords(item.nameKey, text)

/** Igreja cujo nome é exatamente o que a pessoa escreveu, se for uma só. */
export function exactName(typed: string, directory: Directory): Item | undefined {
  const name = normalize(typed)
  const same = name ? directory.items.filter((item) => item.nameKey === name) : []
  return same.length === 1 ? same[0] : undefined
}

/** Até onde uma igreja sem horário ainda interessa a quem busca num lugar. */
const NEARBY_KM = 50

/**
 * Igrejas que o filtro de dia, hora ou "com horário" deixou de fora só porque ainda não
 * sabemos quando é o culto. A tela conta quantas são, para ninguém achar que não existem.
 */
export function countWithoutTimes(filters: Filters, directory: Directory, saved: ReadonlySet<string> = new Set()): number {
  if (!filters.days.length && !filters.periods.length && !filters.withTimes) return 0
  const anyTime: Filters = { ...filters, days: [], periods: [], withTimes: false }
  const { place } = filters
  return directory.items.filter(
    (item) =>
      !item.services.length && !item.closed && matches(item, anyTime, directory, saved) && (!place || (!item.anywhere && distanceKm(place, item) <= NEARBY_KM)),
  ).length
}

/**
 * Do mais perto para o mais longe, ou por cidade quando não há um lugar de partida. Quem
 * tem no nome o que foi escrito vem antes de quem só tem no endereço.
 */
export function search(filters: Filters, directory: Directory, saved: ReadonlySet<string> = new Set()): Result[] {
  const place = filters.place
  const results = directory.items
    .filter((item) => matches(item, filters, directory, saved))
    .map((item) => ({ item, distance: place && !item.anywhere ? distanceKm(place, item) : null }))
  if (place) return results.sort((a, b) => (a.distance ?? 1e6) - (b.distance ?? 1e6))
  const cityId = (item: Item) => `${item.city ?? ''}|${item.region ?? ''}`
  const named = new Set(filters.text ? results.filter(({ item }) => namedLike(item, filters.text)).map(({ item }) => item) : [])
  const inCity: Record<string, number> = {}
  for (const { item } of results) inCity[cityId(item)] = (inCity[cityId(item)] ?? 0) + 1
  return results.sort(
    ({ item: a }, { item: b }) =>
      Number(named.has(b)) - Number(named.has(a)) ||
      Number(!a.city) - Number(!b.city) ||
      // De quem só se sabe a região não há como chegar: vem depois.
      Number(a.anywhere) - Number(b.anywhere) ||
      inCity[cityId(b)]! - inCity[cityId(a)]! ||
      (a.city ?? '').localeCompare(b.city ?? '') ||
      (a.region ?? '').localeCompare(b.region ?? '') ||
      Number(b.services.length > 0) - Number(a.services.length > 0) ||
      a.name.localeCompare(b.name),
  )
}

/* ---------- cidades ---------- */

export const placeLabel = (place: Pick<Place, 'name' | 'region'>, lang: Lang) =>
  [cityName(place.name, lang, place.region), cityName(regionAfter(place.name, place.region), lang)].filter(Boolean).join(', ')

/** Londres é o condado inteiro: as igrejas dali estão nos distritos (Camden, Croydon). Salta e Formosa são cidades dentro de províncias de mesmo nome. */
const wholeRegion = ({ name, region }: { name: string; region: string }) => name === 'London' && region === name

/** Lugares que não são cidade, mas que a pessoa procura pelo nome: as igrejas ficam nas cidades em volta. */
const AREAS: Record<string, string> = {
  '': 'Algarve|Madeira|Crete|Gozo|Lake Como|Tuscany|Sicily|Alderney',
  Canarias: 'Tenerife|Gran Canaria|Lanzarote|Fuerteventura|La Palma',
  'Illes Balears': 'Mallorca|Menorca|Ibiza',
  Andalucía: 'Costa del Sol|Costa de Almería',
  Catalunya: 'Costa Brava',
  'Comunitat Valenciana': 'Costa Blanca',
  'Nouvelle-Aquitaine': 'Dordogne',
  'Provence-Alpes-Côte d’Azur': 'Provence|Luberon|Côte d’Azur',
  'Grand Est': 'Alsace',
  'Pays de la Loire': 'Vendée',
}
export const isArea = ({ name, region }: Pick<Place, 'name' | 'region'>) => !!AREAS[region ?? '']?.split('|').includes(name)

export function citiesFrom(rows: CityRow[], directory: Directory): City[] {
  const churches = new Map(directory.totals.cities.map(([city, region, count]) => [normalize(city) + region, count]))
  const inRegion = (code: string) => directory.totals.cities.reduce((sum, [, region, count]) => sum + (region === code ? count : 0), 0)
  return rows.map(([name, region, lat, lng]) => {
    const key = normalize(name)
    const aliases = cityAliases(name, region)
    // Nas Filipinas a palavra faz parte do nome: "Baguio City".
    if (directory.country.code === 'PH' && !key.endsWith(' city')) aliases.push(`${key} city`)
    return {
      name,
      region,
      lat,
      lng,
      key,
      ...(aliases.length && { aliases }),
      churches: churches.get(key + region) ?? (wholeRegion({ name, region }) ? inRegion(region) : 0),
    }
  })
}

export function findCity(cities: City[], key: string, region?: string): City | undefined {
  let best: City | undefined
  for (const city of cities)
    if ((city.key === key || city.aliases?.includes(key)) && (!region || city.region === region) && (!best || city.churches > best.churches)) best = city
  return best
}

export function nearestCity(cities: City[], point: Point): { city: City; distance: number } | null {
  let best: { city: City; distance: number } | null = null
  let nearby = Infinity
  for (const city of cities) {
    const distance = distanceKm(point, city)
    if (!best || distance < best.distance) best = { city, distance }
  }
  // Bairro que o mapa conhece pelo nome ("Chicago Loop") dá lugar à cidade em volta, que tem igrejas.
  if (best && !best.city.churches)
    for (const city of cities) {
      const distance = distanceKm(point, city)
      if (city.churches && distance < Math.min(10, nearby)) {
        nearby = distance
        best = { city, distance }
      }
    }
  return best
}

/** Distância entre duas grafias, contando letras trocadas de lugar. */
export function spellingDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let beforePrevious: number[] = []
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let lowest = i
    for (let j = 1; j <= b.length; j++) {
      let value = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, beforePrevious[j - 2]! + 1)
      row[j] = value
      lowest = Math.min(lowest, value)
    }
    if (lowest > max) return max + 1
    beforePrevious = previous
    previous = row
  }
  return previous[b.length]!
}

/** "Recfie" → Recife. */
export function similarCities(cities: City[], typed: string): City[] {
  if (typed.length < 4) return []
  const max = typed.length > 6 ? 2 : 1
  return cities
    .filter((city) => city.key[0] === typed[0])
    .map((city) => ({ city, distance: spellingDistance(typed, city.key, max) }))
    .filter((entry) => entry.distance <= max)
    .sort((a, b) => a.distance - b.distance || b.city.churches - a.city.churches)
    .slice(0, 3)
    .map((entry) => entry.city)
}

export function matchingCities(cities: City[], typed: string, limit: number): City[] {
  const plain = normalize(typed)
  const key = translateCity(plain)
  return cities
    .filter((city) => city.key.startsWith(key) || city.aliases?.some((name) => name.startsWith(plain)) || (key.length > 3 && city.key.includes(` ${key}`)))
    .sort(
      (a, b) =>
        Number(b.key === key) - Number(a.key === key) ||
        Number(b.churches > 0) - Number(a.churches > 0) ||
        b.churches - a.churches ||
        a.key.localeCompare(b.key),
    )
    .slice(0, limit)
}

/* ---------- entender a frase digitada ---------- */

const DAYS: Array<[RegExp, number]> = [
  [/\b(domingos?|sundays?)\b/, 0],
  [/\b(segundas?|mondays?|lunes)( feiras?)?\b/, 1],
  [/\b(tercas?|tuesdays?|martes)( feiras?)?\b/, 2],
  [/\b(quartas?|wednesdays?|miercoles)( feiras?)?\b/, 3],
  [/\b(quintas?|thursdays?|jueves)( feiras?)?\b/, 4],
  [/\b(sextas?|fridays?|viernes)( feiras?)?\b/, 5],
  [/\b(sabados?|saturdays?)\b/, 6],
]

const TRADITIONS: Array<[RegExp, Tradition]> = [
  [/\b(anglo ?catolic[ao]s?|anglo catholic|high church|igreja alta|iglesia alta)\b/, 'anglo-catholic'],
  [/\b(reformad[ao]s?|reformed|calvinistas?)\b/, 'reformed'],
  [/\b(evangelica(l|is)?|evangelicals?|low church|igreja baixa|iglesia baja|evangelicos?)\b/, 'evangelical'],
  [/\b(carismatic[ao]s?|charismatic)\b/, 'charismatic'],
  [/\b(broad church|igreja ampla|iglesia amplia)\b/, 'broad'],
]

/** Como se escreve em outra língua do site → como está na lista de cidades. */
const CITY_ALIASES: Record<string, string> = {
  londres: 'london',
  edimburgo: 'edinburgh',
  'nova york': 'new york',
  'nova iorque': 'new york',
  filadelfia: 'philadelphia',
  'cidade do cabo': 'cape town',
  joanesburgo: 'johannesburg',
  'nueva york': 'new york',
  'nueva orleans': 'new orleans',
  'ciudad del cabo': 'cape town',
  johannesburgo: 'johannesburg',
  lisbon: 'lisboa',
  oporto: 'porto',
  'sao francisco': 'san francisco',
}

export function translateCity(typed: string): string {
  let text = typed
  for (const [from, to] of Object.entries(CITY_ALIASES)) if (text.includes(from)) text = text.replace(from, to)
  return text
}

const NOISE =
  /\b(igrejas?|anglican[ao]s?|episcopa(l|is)|cultos?|missas?|churches|church|anglicans?|dioceses?|services?|perto|proxim[ao]s?|near|uma?|the|find|quero|encontrar|iglesias?|misas?|diocesis|cerca|cercan[ao]s?|una|busco|buscar|quiero)\b/g

const trimPrepositions = (text: string) =>
  text
    .replace(/^((em|no|na|nos|nas|de|do|da|in|at|around|on|en|del|a) )+/, '')
    .replace(/( (em|no|na|de|do|da|a|in|on|at|en|del))+$/, '')
    .trim()

export interface SearchContext {
  directory: Directory
  cities: City[]
  lang: Lang
}

interface PostalCode {
  name: string | Record<Lang, string>
  pattern: RegExp
  digits: number
  base?: number
  spread?: (code: string) => string
}
const POSTAL_WORDS: Record<Lang, string> = { pt: 'código postal', en: 'postal code', es: 'código postal' }
const ZIP: PostalCode = { name: { pt: 'ZIP', en: 'ZIP', es: 'código postal' }, pattern: /^\d{5}(-\d{4})?$/, digits: 5 }
/** "SW1A 1AA": área, distrito e final têm tamanhos diferentes, e cada parte ganha o seu lugar fixo. */
const BRITISH: PostalCode = {
  name: '',
  pattern: /^[a-z]{1,2}\d[a-z\d]?( ?\d[a-z]{2})?$/i,
  digits: 8,
  base: 36,
  spread: (code) => {
    const [, area = '', number = '', letter = '', end = ''] = /^([a-z]+)(\d+?)([a-z]?)(\d[a-z]{2})?$/i.exec(code.replace(/ /g, '')) ?? []
    return area.padEnd(2, '0') + number.padStart(2, '0') + letter.padEnd(1, '0') + end
  },
}

/** "D02 X285", na República, ou o código britânico, na Irlanda do Norte. */
const IRISH: PostalCode = {
  name: '',
  pattern: /^(bt\d{1,2}( ?\d[a-z]{2})?|[ac-fhknprtv-y]\d[\dw]( ?[a-z\d]{4})?)$/i,
  digits: 8,
  base: 36,
  spread: (code) => (/^bt/i.test(code) ? BRITISH.spread!(code) : code),
}
const fourDigits = (en: string): PostalCode => ({ name: { pt: 'código postal', en, es: 'código postal' }, pattern: /^\d{4}$/, digits: 4 })
const FIVE_DIGITS: PostalCode = { name: POSTAL_WORDS, pattern: /^\d{5}$/, digits: 5 }

/** Código postal que a busca entende, por país. A distância parte da igreja com o número mais próximo. */
const POSTAL_CODES: Record<string, PostalCode> = {
  BR: { name: 'CEP', pattern: /^\d{5}-?\d{3}$/, digits: 8 },
  US: ZIP,
  PR: ZIP,
  VI: ZIP,
  // Letras e números; a primeira metade basta.
  CA: { name: '', pattern: /^[a-z]\d[a-z]( ?\d[a-z]\d)?$/i, digits: 6, base: 36 },
  ENG: BRITISH,
  SCT: BRITISH,
  WLS: BRITISH,
  IE: IRISH,
  AU: fourDigits('postcode'),
  NZ: fourDigits('postcode'),
  ZA: fourDigits('postal code'),
  MX: FIVE_DIGITS,
  MY: FIVE_DIGITS,
  SG: { name: POSTAL_WORDS, pattern: /^\d{6}$/, digits: 6 },
  JP: { name: POSTAL_WORDS, pattern: /^\d{3}-?\d{4}$/, digits: 7 },
  KR: FIVE_DIGITS,
  IM: BRITISH,
  JE: BRITISH,
  GG: BRITISH,
  DE: FIVE_DIGITS,
  ES: FIVE_DIGITS,
  FR: FIVE_DIGITS,
  IT: FIVE_DIGITS,
  AT: fourDigits('postal code'),
  BE: fourDigits('postal code'),
  CH: fourDigits('postal code'),
  // "1012 AB": os quatro números bastam.
  NL: { name: POSTAL_WORDS, pattern: /^\d{4}( ?[a-z]{2})?$/i, digits: 4 },
}

/** "culto em inglês domingo de manhã no Recife" → filtros. */
export function understand(typed: string, { directory, cities, lang }: SearchContext, now = nowIn(directory.country.timezone)): Filters {
  const filters = emptyFilters()

  const postal = POSTAL_CODES[directory.country.code]
  if (postal?.pattern.test(typed.trim())) {
    const digits = (code: string) =>
      parseInt(
        (postal.spread?.(code) ?? code)
          .replace(/[^a-z\d]/gi, '')
          .slice(0, postal.digits)
          .padEnd(postal.digits, '0'),
        postal.base ?? 10,
      )
    const target = digits(typed)
    const nearest = directory.items
      .filter((item) => item.church?.postalCode)
      .sort((a, b) => Math.abs(digits(a.church!.postalCode!) - target) - Math.abs(digits(b.church!.postalCode!) - target))[0]
    if (nearest)
      filters.place = {
        name: `${typeof postal.name === 'string' ? postal.name : postal.name[lang]} ${typed.trim().toUpperCase()}`.trim(),
        region: nearest.region ?? '',
        lat: nearest.lat,
        lng: nearest.lng,
        postalCode: true,
      }
    return filters
  }

  let text = ` ${translateCity(normalize(typed))} `
  const take = (pattern: RegExp, apply: (match: RegExpMatchArray) => void) => {
    const match = text.match(pattern)
    if (!match) return
    apply(match)
    text = text.replace(pattern, ' ')
  }

  take(
    /\b((culto|missa|igreja)s? em ingles|(culto|misa|iglesia|servicio)s? en ingles|(services? |worship )?in english|english( speaking| services?)?|ingles)\b/,
    () => {
      // Num país de língua inglesa todas são: as palavras saem da busca, e nada se filtra.
      filters.english = directory.items.some((item) => item.english)
    },
  )
  // Sem horário para a maior parte das igrejas, as palavras saem da busca, mas não filtram: esconderiam quase todas.
  const onDay = (day: number) => directory.hasTimes && filters.days.push(day)
  const during = (period: Period) => directory.hasTimes && filters.periods.push(period)
  take(/\b(hoje|today|hoy)\b/, () => onDay(now.day))
  // "Mañana" é o dia seguinte e também a parte do dia: "mañana por la mañana", "el domingo por la mañana".
  take(/\b(por|de|en|a) la mananas?\b|\b(?<=(domingo|lunes|martes|miercoles|jueves|viernes|sabado) )manana\b/, () => during('morning'))
  take(/\b(amanha|tomorrow|manana)\b/, () => onDay((now.day + 1) % 7))
  // "El domingo": o artigo sai junto, senão fica sobrando na busca.
  text = text.replace(/\b(el|los) (?=(domingo|lunes|martes|miercoles|jueves|viernes|sabado)s?\b)/g, '')
  for (const [pattern, day] of DAYS) take(pattern, () => onDay(day))
  take(/\b((de|pela|da|in the|on) )?(manha|mornings?)\b/, () => during('morning'))
  take(/\b((a|de|da|in the|(por|de|en|a) la) )?(tarde|afternoons?)\b/, () => during('afternoon'))
  take(/\b((a|de|da|in the|(por|de|en|a) la) )?(noite|noches?|evenings?|nights?)\b/, () => during('evening'))

  const chosen = new Set<string>()
  for (const organization of directory.organizations.values()) {
    if (organization.independent) continue
    for (const name of new Set(Object.values(organization.names).map(normalize))) {
      if (!name || !text.includes(` ${name} `)) continue
      chosen.add(organization.slug)
      text = text.replace(name, ' ')
    }
  }
  // Depois dos nomes: "Iglesia Española Reformada Episcopal" é uma igreja, e não o filtro "reformada".
  for (const [pattern, tradition] of TRADITIONS) take(pattern, () => filters.traditions.push(tradition))
  for (const organization of directory.organizations.values()) {
    const acronym = normalize(organization.acronym)
    if (acronym.length > 1) take(new RegExp(`\\b${acronym}\\b`), () => chosen.add(organization.slug))
  }
  filters.organizations = [...chosen]
  // "ACNA, ACC ou APA", "sábado e domingo": o que sobra entre as escolhas não é nome de igreja.
  if (chosen.size + filters.traditions.length + filters.days.length + filters.periods.length > 1) text = text.replace(/ (e|ou|and|or|y|o|u)(?= )/g, ' ')

  text = text.replace(NOISE, ' ').replace(/\s+/g, ' ').trim()
  const afterPreposition = ` ${text}`.match(/ (em|no|na|in|near|en) (.+)$/)
  text = trimPrepositions(text)
  if (!text) return filters

  const regions = directory.regions.map((region) => ({
    code: region.code,
    keys: [...new Set([...Object.values(region.names).map(normalize), region.code.toLowerCase()])],
    // "St. Andrew" acha "Kingston and St. Andrew", e "Labrador", "Newfoundland and Labrador".
    halves: region.names.en.includes(' and ')
      ? [region.names.pt.split(' e '), region.names.en.split(' and '), region.names.es.split(/ [ye] /)].flat().map(normalize)
      : [],
  }))
  const locate = (key: string): Pick<Filters, 'place'> | Pick<Filters, 'region'> | null => {
    // "Recife PE", "Reigate, Surrey"
    const inside = regions.find(({ keys }) => keys.some((name) => key.endsWith(` ${name}`) && findCity(cities, key.slice(0, -name.length - 1))))
    if (inside) {
      const name = inside.keys.find((entry) => key.endsWith(` ${entry}`))!
      const city = findCity(cities, key.slice(0, -name.length - 1), inside.code)
      if (city) return { place: city }
    }
    const region = regions.find((entry) => entry.keys.includes(key))
    const city = findCity(cities, key)
    // "São Paulo" é cidade e estado: a cidade vence quando tem igreja.
    if (city && (!region || city.churches)) return { place: city }
    const half = region ?? regions.find((entry) => entry.halves.includes(key))
    return half ? { region: half.code } : null
  }
  const known = (place: ReturnType<typeof locate>) => Boolean(place && ('region' in place || (place.place as City).churches))

  if (afterPreposition) {
    const tail = trimPrepositions(afterPreposition[2]!)
    const place = locate(tail)
    if (place) {
      Object.assign(filters, place)
      filters.text = trimPrepositions(` ${text} `.replace(new RegExp(` ?(em|no|na|in|near|en)? ?${tail} $`), ' ').trim())
      return filters
    }
  }

  const place = locate(text)
  if (place && (known(place) || directory.byDiocese || !directory.items.some((item) => item.nameKey.includes(text)))) return Object.assign(filters, place)

  // "catedral recife": o fim é um lugar e o começo aparece no nome de alguma igreja.
  const words = text.split(' ')
  for (let size = Math.min(5, words.length - 1); size > 0; size--) {
    const tail = locate(words.slice(-size).join(' '))
    if (!known(tail)) continue
    const rest = trimPrepositions(words.slice(0, -size).join(' '))
    if (!rest || directory.items.some((item) => hasWords(item.haystack, rest))) return Object.assign(filters, tail, { text: rest })
  }
  filters.text = text
  return filters
}

/* ---------- filtros em palavras ---------- */

export interface Tag {
  id: string
  /** A que filtro a escolha pertence. */
  group: string
  label: string
  /** Filtro de verdade, e não o lugar ou o texto buscado. */
  filter: boolean
  remove: (filters: Filters) => void
}

export function tagsOf(filters: Filters, directory: Directory, t: Text, lang: Lang): Tag[] {
  const tags: Tag[] = []
  const add = (id: string, label: string, remove: Tag['remove'], filter = true, group = id) => tags.push({ id, group, label, remove, filter })
  const each = <T extends string | number>(
    group: 'days' | 'periods' | 'organizations' | 'traditions' | 'marriages',
    values: T[],
    label: (value: T) => string,
  ) => {
    for (const value of values)
      add(`${group}-${value}`, label(value), (f) => Object.assign(f, { [group]: (f[group] as T[]).filter((other) => other !== value) }), true, group)
  }
  if (filters.place) add('place', filters.place.postalCode ? filters.place.name : placeLabel(filters.place, lang), (f) => (f.place = null), false)
  if (filters.region) add('region', regionName(directory, filters.region, lang), (f) => (f.region = null), false)
  if (filters.text) add('text', `“${filters.text}”`, (f) => (f.text = ''), false)
  each('days', [...filters.days].sort(), (day) => t.days.long[day]!)
  each('periods', filters.periods, (period) => t.filters[period])
  each('organizations', filters.organizations, (slug) => organizationShort(directory.organizations.get(slug), lang))
  each('traditions', filters.traditions, (tradition) => t.traditions[tradition])
  if (filters.women) add('women', filters.women === 'yes' ? t.filters.womenYes : t.filters.womenNo, (f) => (f.women = null))
  each('marriages', filters.marriages, (marriage) => `${t.filters.marriage}: ${t.marriage[marriage].toLowerCase()}`)
  if (filters.withTimes) add('withTimes', t.filters.withTimes, (f) => (f.withTimes = false))
  if (filters.english) add('english', t.filters.inEnglish, (f) => (f.english = false))
  if (filters.saved) add('saved', t.filters.saved, (f) => (f.saved = false))
  return tags
}

const itemsWord = (directory: Directory, t: Text) => (directory.byDiocese ? t.common.diocesesTitle : t.search.churches)

/** "ACNA, ACC e APA". */
function listed(names: string[], t: Text): string {
  const last = names.at(-1) ?? ''
  return names.length > 1 ? `${names.slice(0, -1).join(', ')}${t.common.and}${last}` : last
}
const organizationNames = (filters: Filters, directory: Directory, t: Text, lang: Lang) =>
  listed(
    filters.organizations.map((slug) => organizationShort(directory.organizations.get(slug), lang)),
    t,
  )

/** "Igrejas em Recife, domingo de manhã". */
export function phraseOf(filters: Filters, directory: Directory, t: Text, lang: Lang): string {
  const what = [
    itemsWord(directory, t),
    organizationNames(filters, directory, t, lang),
    filters.traditions.length && `(${filters.traditions.map((tradition) => t.traditions[tradition].toLowerCase()).join(', ')})`,
    filters.text && `“${filters.text}”`,
    filters.english && t.filters.inEnglish.toLowerCase(),
    filters.place &&
      (filters.place.postalCode ? `${t.results.nearPostalCode} ${filters.place.name}` : t.results.in(cityName(filters.place.name, lang, filters.place.region))),
    filters.region && inRegion(filters.region, directory, t, lang),
  ]
  const when = [filters.days.map((day) => t.days.long[day]).join(', '), filters.periods.map((period) => t.periods[period]).join(', ')]
  return [what.filter(Boolean).join(' '), when.filter(Boolean).join(' ')].filter(Boolean).join(', ')
}

/** "no estado Bahia", "na província Gauteng". A Cidade do México é um estado, mas ninguém a chama assim. */
function inRegion(code: string, directory: Directory, t: Text, lang: Lang): string {
  const name = regionName(directory, code, lang)
  if (
    /^(Cidade d|Ciudad d|Kuala Lumpur|Labuan|Putrajaya|Kowloon|Metro Manila|Seoul|Seul|Seúl|Busan|Daegu|Daejeon|Gwangju|Incheon|Sejong|Ulsan|Trinidad|Trindade|Tobago|Jakarta|Jacarta|Yakarta|Havana|La Habana|Bogotá|Nairobi|Nairóbi|Mombasa|Mombaça|Harare|Bulawayo|Dar es Salaam|Zanzibar|Zanzíbar|Pemba|Delhi|Délhi|Chandigarh)|^(Mexico|Maputo) City$/.test(
      name,
    )
  )
    return t.results.in(name)
  // "en la Comunidad de Madrid", "en las Islas Baleares": com artigo, o nome já diz o que é.
  if (lang === 'es' && withPlace(name) !== 'en') return `${withPlace(name)} ${name}`
  if (/^(Novos|New) Territ/.test(name)) return lang === 'pt' ? `nos ${name}` : `in the ${name}`
  // "na Província Ocidental", "in Western Province", "na Ilha de Hong Kong": o nome já diz o que é.
  if (/^(Hong Kong|Prince Edward) Island$/.test(name)) return `on ${name}`
  if (/^(Província|Ilha) | Province$/.test(name)) return lang === 'pt' ? `na ${name}` : `in ${name}`
  if (/^(Alta )?Região | Region$/.test(name)) return lang === 'pt' ? `na ${name}` : `in the ${name}`
  if (/^(Distrito|Território) |^Federal Capital/.test(name)) return lang === 'pt' ? `no ${name}` : `in the ${name}`
  if (/^Ilhas | Islands$/.test(name)) return lang === 'pt' ? `nas ${name}` : `in the ${name}`
  // Nas Bahamas, cada região é uma ilha, e o nome basta.
  if (directory.country.code === 'BS') return t.results.in(name)
  return `${regionWord(t.results.inRegion, directory, lang)} ${name}`
}

export function titleOf(filters: Filters, directory: Directory, t: Text, lang: Lang): string {
  const items = itemsWord(directory, t)
  if (filters.place)
    return `${items} ${filters.place.postalCode ? `${t.results.nearPostalCode} ${filters.place.name}` : t.results.near(cityName(filters.place.name, lang, filters.place.region))}`
  if (filters.region) return `${items} ${inRegion(filters.region, directory, t, lang)}`
  if (filters.text) return t.results.resultsFor(filters.text)
  // Com muitas, o título não cabe no celular; os filtros marcados já dizem quais são.
  if (filters.organizations.length && filters.organizations.length <= 3) return `${items}: ${organizationNames(filters, directory, t, lang)}`
  return `${items} ${countryIn(directory, lang)}`
}

/** "no Brasil", "in Brazil". */
export const countryIn = (directory: Pick<Directory, 'country'>, lang: Lang) => directory.country.in?.[lang] ?? `(${directory.country.names[lang]})`

/** Cada país com o seu código postal e a sua medida; onde não buscamos por código, ele sai da frase. */
export function localWords(text: string, { country }: Pick<Directory, 'country'>, lang: Lang): string {
  const postal = POSTAL_CODES[country.code]
  if (lang === 'es' && postal) return country.code === 'BR' ? text.replace('código postal', 'CEP') : text
  const words: Record<string, [string, string]> = {
    US: ['ZIP code', 'ZIP'],
    PR: ['ZIP code', 'ZIP'],
    VI: ['ZIP code', 'ZIP'],
    CA: ['postal code', 'código postal'],
    IE: ['Eircode', 'código postal'],
    AU: ['postcode', 'código postal'],
    NZ: ['postcode', 'código postal'],
    ZA: ['postal code', 'código postal'],
    MX: ['postal code', 'código postal'],
    MY: ['postcode', 'código postal'],
    ...Object.fromEntries(['AT', 'BE', 'CH', 'DE', 'ES', 'FR', 'IT', 'JP', 'KR', 'NL', 'SG'].map((code) => [code, ['postal code', 'código postal']])),
    ...Object.fromEntries(['ENG', 'SCT', 'WLS', 'IM', 'JE', 'GG'].map((code) => [code, ['postcode', 'código postal']])),
  }
  const local = words[country.code]
  const named = !postal
    ? text.replace(/, (CEP|postcode|código postal) (ou|or|o) /, ' $2 ')
    : local
      ? text.replace('postcode', local[0]).replace('CEP', local[1])
      : text
  if (!country.miles || lang !== 'en') return named
  return named.replace('50 km', '30 miles').replace('100 km', '60 miles').replace('200 km', '125 miles')
}

/** Como se chama cada parte do país onde não são estados. Em espanhol, `SPANISH_REGION_WORDS`. */
const REGION_WORDS: Record<string, Record<'pt' | 'en', string>> = {
  CA: { pt: 'província', en: 'province' },
  VI: { pt: 'ilha', en: 'island' },
  ENG: { pt: 'condado', en: 'county' },
  SCT: { pt: 'região', en: 'council area' },
  WLS: { pt: 'condado', en: 'county' },
  IE: { pt: 'condado', en: 'county' },
  NZ: { pt: 'região', en: 'region' },
  ZA: { pt: 'província', en: 'province' },
  AR: { pt: 'província', en: 'province' },
  CL: { pt: 'região', en: 'region' },
  UY: { pt: 'departamento', en: 'department' },
  ES: { pt: 'região', en: 'region' },
  FR: { pt: 'região', en: 'region' },
  AO: { pt: 'província', en: 'province' },
  MZ: { pt: 'província', en: 'province' },
  LK: { pt: 'província', en: 'province' },
  JP: { pt: 'província', en: 'prefecture' },
  KR: { pt: 'província', en: 'province' },
  PH: { pt: 'província', en: 'province' },
  // "Paróquia", aqui, faria pensar na igreja.
  JM: { pt: 'distrito', en: 'parish' },
  BB: { pt: 'distrito', en: 'parish' },
  BS: { pt: 'ilha', en: 'island' },
  TT: { pt: 'ilha', en: 'island' },
  CO: { pt: 'departamento', en: 'department' },
  HN: { pt: 'departamento', en: 'department' },
  HT: { pt: 'departamento', en: 'department' },
  CR: { pt: 'província', en: 'province' },
  CU: { pt: 'província', en: 'province' },
  DO: { pt: 'província', en: 'province' },
  EC: { pt: 'província', en: 'province' },
  ID: { pt: 'província', en: 'province' },
  KE: { pt: 'condado', en: 'county' },
  TZ: { pt: 'região', en: 'region' },
  GH: { pt: 'região', en: 'region' },
  MW: { pt: 'região', en: 'region' },
  UG: { pt: 'região', en: 'region' },
  ZM: { pt: 'província', en: 'province' },
  ZW: { pt: 'província', en: 'province' },
  PK: { pt: 'província', en: 'province' },
  // Em Mianmar, metade são "regiões" e metade, "estados".
  MM: { pt: 'região', en: 'region' },
}

const MASCULINE = new Set(['condado', 'departamento', 'distrito'])
const FEMININE: Record<string, string> = { num: 'numa', no: 'na', nos: 'nas', do: 'da', dos: 'das' }

/** No Canadá, na Argentina, na África do Sul, em Angola, em Moçambique, no Sri Lanka, no Japão, na Coreia do Sul, nas Filipinas, na Indonésia, na Costa Rica, em Cuba, no Equador, na República Dominicana, no Paquistão, na Zâmbia e no Zimbábue são províncias; no Chile, na Nova Zelândia, na Tanzânia, em Gana, no Maláui e em Uganda, regiões; no Uruguai, na Colômbia, em Honduras e no Haiti, departamentos; nas Ilhas Virgens, nas Bahamas e em Trindade e Tobago, ilhas; na Inglaterra, em Gales, na Irlanda e no Quênia, condados; na Escócia, as áreas de conselho. */
export function regionWord(text: string, directory: Pick<Directory, 'country'>, lang: Lang): string {
  if (lang === 'es') {
    const spanish = SPANISH_REGION_WORDS[directory.country.code]
    return spanish ? spanishRegionWord(text, spanish) : text
  }
  const word = REGION_WORDS[directory.country.code]?.[lang]
  if (!word) return text
  return lang === 'pt'
    ? text.replace(/\b(num|nos?|dos?) estado/, (_, before: string) => `${MASCULINE.has(word) ? before : FEMININE[before]} estado`).replace('estado', word)
    : text
        .replace('in the state', word === 'island' ? 'on the state' : 'in the state')
        .replace('a state', `${/^[aeiou]/.test(word) ? 'an' : 'a'} state`)
        .replace('state', word)
}

/** O que muda ao tirar cada filtro, com todas as escolhas dele, quando a busca não achou nada. */
export function wayOut(filters: Filters, directory: Directory, t: Text, lang: Lang, saved: ReadonlySet<string>): Array<{ tag: Tag; count: number }> {
  const groups = new Map<string, Tag[]>()
  for (const tag of tagsOf(filters, directory, t, lang)) if (tag.id !== 'place') groups.set(tag.group, [...(groups.get(tag.group) ?? []), tag])
  return [...groups.values()]
    .map((tags): Tag => ({
      ...tags[0]!,
      label: listed(
        tags.map((tag) => tag.label),
        t,
      ),
      remove: (next) => tags.forEach((tag) => tag.remove(next)),
    }))
    .map((tag) => {
      const without = cloneFilters(filters)
      tag.remove(without)
      return { tag, count: hasFilters(without) || without.place ? directory.items.filter((item) => matches(item, without, directory, saved)).length : 0 }
    })
    .filter((entry) => entry.count)
}

export const cloneFilters = (filters: Filters): Filters => ({
  ...filters,
  days: [...filters.days],
  periods: [...filters.periods],
  organizations: [...filters.organizations],
  traditions: [...filters.traditions],
  marriages: [...filters.marriages],
})

/** Buscas guardadas no aparelho quando cada filtro só aceitava uma escolha. */
type OldFilters = Partial<Filters & { period: Period | null; organization: string | null; tradition: Tradition | null; marriage: Marriage | null }>

export function restoreFilters({ period, organization, tradition, marriage, ...stored }: OldFilters): Filters {
  const old = emptyFilters({
    periods: period ? [period] : [],
    organizations: organization ? [organization] : [],
    traditions: tradition ? [tradition] : [],
    marriages: marriage ? [marriage] : [],
  })
  return { ...old, ...stored }
}

/* ---------- filtros no endereço da página ---------- */

type Query = Record<string, unknown>

export function filtersToQuery(filters: Filters, lang: Lang): Record<string, string> {
  const query: Record<string, string> = {}
  const place = filters.place
  const label = place ? (place.postalCode ? place.name.replace(/^\D+ /, '') : placeLabel(place, lang)) : ''
  const typed = [filters.text, label].filter(Boolean).join(' ')
  if (typed) query.q = typed
  // Duas casas dão cerca de 1 km: em "Perto de mim", o endereço da página não diz onde a pessoa está.
  if (place && !place.postalCode) query.at = `${place.lat.toFixed(2)},${place.lng.toFixed(2)}`
  if (filters.region) query.region = filters.region
  if (filters.days.length) query.day = [...filters.days].sort().join(',')
  if (filters.periods.length) query.time = filters.periods.join(',')
  if (filters.organizations.length) query.org = filters.organizations.join(',')
  if (filters.traditions.length) query.tradition = filters.traditions.join(',')
  if (filters.women) query.women = filters.women
  if (filters.marriages.length) query.marriage = filters.marriages.join(',')
  if (filters.english) query.english = '1'
  if (filters.withTimes) query.times = '1'
  if (filters.saved) query.saved = '1'
  return query
}

const PERIOD_VALUES: Period[] = ['morning', 'afternoon', 'evening']
const TRADITION_VALUES: Tradition[] = ['anglo-catholic', 'reformed', 'evangelical', 'charismatic', 'broad']
const MARRIAGE_VALUES: Marriage[] = ['inclusive', 'blessings', 'man-woman', 'two-teachings', 'discerning']

export function filtersFromQuery(query: Query, context: SearchContext): Filters {
  const read = (name: string) => {
    const value = query[name]
    return typeof value === 'string' ? value : ''
  }
  /** "acna,acc,apa": só o que existe, uma vez cada. */
  const listOf = <T extends string>(name: string, exists: (value: string) => boolean) => [...new Set(read(name).split(','))].filter(exists) as T[]
  const among = (values: readonly string[]) => (value: string) => values.includes(value)
  const typed = read('q')
  const filters = typed ? understand(typed, context) : emptyFilters()
  const at = read('at').match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/)
  if (at) {
    const point = { lat: Number(at[1]), lng: Number(at[2]) }
    const near = nearestCity(context.cities, point)
    // O ponto pode ser o da pessoa ("Perto de mim"), e não o centro da cidade.
    if (near && near.distance < 120) filters.place = { ...near.city, ...point }
  }
  if (context.directory.regions.some((region) => region.code === read('region'))) filters.region = read('region')
  const days = read('day')
    .split(',')
    .filter((day) => /^[0-6]$/.test(day))
    .map(Number)
  if (context.directory.hasTimes) {
    if (days.length) filters.days = days
    const periods = listOf<Period>('time', among(PERIOD_VALUES))
    if (periods.length) filters.periods = periods
  }
  const organizations = listOf<string>('org', (slug) => context.directory.organizations.has(slug))
  if (organizations.length) filters.organizations = organizations
  const traditions = listOf<Tradition>('tradition', among(TRADITION_VALUES))
  if (traditions.length) filters.traditions = traditions
  filters.women = read('women') === 'yes' ? 'yes' : read('women') === 'no' ? 'no' : null
  filters.marriages = listOf<Marriage>('marriage', among(MARRIAGE_VALUES))
  filters.english = read('english') === '1' || filters.english
  filters.withTimes = read('times') === '1'
  filters.saved = read('saved') === '1'
  return filters
}

/* ---------- lista agrupada ---------- */

export interface ResultGroup {
  title: string
  results: Result[]
}

/** Agrupa por distância quando há um lugar de partida; senão, por cidade ou jurisdição. */
export function groupResults(results: Result[], filters: Filters, directory: Directory, t: Text, lang: Lang): ResultGroup[] {
  const place = filters.place
  const groups = new Map<string, ResultGroup>()
  const put = (id: string, title: string, result: Result) => {
    if (!groups.has(id)) groups.set(id, { title, results: [] })
    groups.get(id)!.results.push(result)
  }
  if (directory.byDiocese) {
    const nearest = Math.min(...results.flatMap((result) => (result.distance == null ? [] : [result.distance])))
    const level = ({ item, distance }: Result) =>
      item.anywhere ? 3 : place?.region && item.regions.includes(place.region) ? 0 : (distance ?? 0) <= Math.max(120, nearest * 1.7) ? 1 : 2
    if (!place) {
      const byName = [...results].sort((a, b) => a.item.organization.localeCompare(b.item.organization) || a.item.name.localeCompare(b.item.name))
      for (const result of byName) put(result.item.organization, organizationName(directory.organizations.get(result.item.organization), lang), result)
      return [...groups.values()]
    }
    const region = place.region ? regionName(directory, place.region, lang) : ''
    for (const wanted of [0, 1, 2, 3])
      for (const result of results) if (level(result) === wanted) put(String(wanted), t.results.dioceseGroups[wanted]!(region), result)
    return [...groups.values()]
  }
  if (place) {
    const sameCity = (item: Item) =>
      !place.postalCode && (item.region ?? '') === place.region && (wholeRegion(place) || normalize(item.city) === normalize(place.name))
    const level = ({ item, distance }: Result) => (sameCity(item) ? 0 : item.anywhere ? 3 : (distance ?? 0) <= 50 ? 1 : (distance ?? 0) <= 200 ? 2 : 3)
    for (const wanted of [0, 1, 2, 3])
      for (const result of results)
        if (level(result) === wanted)
          put(String(wanted), localWords(t.results.groups[wanted]!(cityName(place.name, lang, place.region)), directory, lang), result)
    return [...groups.values()]
  }
  for (const result of results) {
    const title = cityLabel(result.item, directory, t.church.cityUnknown)
    put(title, title, result)
  }
  return [...groups.values()]
}

/** Horários de domingo mais comuns, para o cadastro. */
export function commonSundayTimes(directory: Directory, limit = 4): string[] {
  const count: Record<string, number> = {}
  for (const item of directory.items) for (const service of worshipServices(item)) if (service.day === 0) count[service.time] = (count[service.time] ?? 0) + 1
  return Object.keys(count)
    .sort((a, b) => count[b]! - count[a]!)
    .slice(0, limit)
    .sort((a, b) => hourOf(a) - hourOf(b))
}
