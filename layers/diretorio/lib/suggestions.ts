import { cityAliases, cityLabel, cityName, organizationName, organizationShort, regionName, type Directory, type Item } from './directory'
import { distanceKm, distanceLabel } from './geo'
import type { IconName } from './icons'
import { capitalize, hasWords, normalize } from './normalize'
import type { PostalRow } from './postal'
import { scheduleLine } from './schedule'
import {
  emptyFilters,
  matchingCities,
  phraseOf,
  placeLabel,
  regionWord,
  search,
  similarCities,
  translateCity,
  understand,
  type Filters,
  type Place,
} from './search'
import type { Text } from './text'
import type { City, CityRow, CountrySummary, Lang } from './types'

/** O que acontece ao escolher uma sugestão; quem executa é a caixa de busca. */
export type SuggestionAction =
  | { type: 'search'; filters: Filters; typed: string }
  | { type: 'city'; city: City }
  | { type: 'item'; item: Item }
  | { type: 'organization'; slug: string }
  | { type: 'country'; country: CountrySummary; place?: Place }
  | { type: 'near' | 'quiz' | 'countries' | 'add' }

export interface Suggestion {
  icon: IconName
  label: string
  /** Trecho digitado, para destacar no nome. */
  typed?: string
  hint?: string
  count?: string
  strong?: boolean
  action: SuggestionAction
}

export interface SuggestionGroup {
  title: string
  items: Suggestion[]
  /** Buscas recentes, que dá para apagar. */
  recent?: boolean
}

export interface SuggestionContext {
  directory: Directory
  cities: City[]
  /** A parte da tabela de códigos postais onde está o que foi digitado. */
  postalCodes?: PostalRow[]
  t: Text
  lang: Lang
}

const count = (value: number, { t, directory }: SuggestionContext) => (directory.byDiocese ? t.common.dioceses(value) : t.common.churches(value))

function cityHint(city: City, { directory, t, lang }: SuggestionContext): string {
  if (directory.byDiocese) return city.region ? regionName(directory, city.region, lang) : ''
  if (city.churches || !directory.items.length) return ''
  let nearest: { item: Item; distance: number } | null = null
  for (const item of directory.items) {
    const distance = distanceKm(city, item)
    if (item.city && !item.closed && (!nearest || distance < nearest.distance)) nearest = { item, distance }
  }
  return nearest
    ? t.search.cityWithout(cityLabel(nearest.item, directory, t.church.cityUnknown), distanceLabel(nearest.distance, lang, directory.country.miles))
    : ''
}

const citySuggestion = (city: City, typed: string, context: SuggestionContext, action?: SuggestionAction): Suggestion => ({
  icon: 'pin',
  label: placeLabel(city, context.lang),
  typed,
  hint: cityHint(city, context),
  count: city.churches && !context.directory.byDiocese ? context.t.common.churches(city.churches) : '',
  action: action ?? { type: 'search', filters: emptyFilters({ place: city }), typed: placeLabel(city, context.lang) },
})

/** Para começar: as cidades com mais igrejas, ou as principais onde só há dioceses. */
export function startCities({ directory, cities }: Pick<SuggestionContext, 'directory' | 'cities'>, limit = 5): City[] {
  if (!directory.byDiocese)
    return cities
      .filter((city) => city.churches)
      .sort((a, b) => b.churches - a.churches)
      .slice(0, limit)
  return (directory.country.cities ?? []).flatMap((name) => cities.find((city) => city.key === normalize(name)) ?? []).slice(0, limit)
}

const anotherCountry = ({ t, directory, lang }: SuggestionContext): Suggestion => ({
  icon: 'world',
  label: t.search.anotherCountry,
  hint: directory.country.names[lang],
  action: { type: 'countries' },
})

/** Antes de digitar: atalhos úteis em vez de uma tela vazia. */
export function shortcuts(recent: Array<{ label: string; filters: Filters }>, context: SuggestionContext): SuggestionGroup[] {
  const { t, directory } = context
  return [
    {
      title: '',
      items: [
        { icon: 'target', label: t.search.nearMe, hint: t.search.nearMeHint, strong: true, action: { type: 'near' } },
        { icon: 'compass', label: t.search.quiz, hint: t.search.quizHint, action: { type: 'quiz' } },
      ],
    },
    {
      title: t.search.recent,
      recent: true,
      items: recent.map(({ label, filters }) => ({
        icon: 'history',
        label,
        action: { type: 'search', filters: { ...emptyFilters(), ...filters }, typed: label },
      })),
    },
    { title: directory.byDiocese ? t.search.startCities : t.search.topCities, items: startCities(context).map((city) => citySuggestion(city, '', context)) },
    { title: '', items: [anotherCountry(context)] },
  ]
}

/** Só cidades: quiz e cadastro. */
export function citySuggestions(typed: string, context: SuggestionContext): SuggestionGroup[] {
  const key = translateCity(normalize(typed))
  if (!key) return []
  const found = matchingCities(context.cities, typed, 5)
  const toSuggestion = (city: City) => citySuggestion(city, typed, context, { type: 'city', city })
  return [
    { title: '', items: found.map(toSuggestion) },
    { title: context.t.search.didYouMean, items: found.length ? [] : similarCities(context.cities, key).map(toSuggestion) },
  ]
}

export interface WorldContext {
  countries: CountrySummary[]
  /** Principais cidades de cada país (`public/diretorio/cidades/principais.json`). */
  mainCities: Record<string, CityRow[]>
}

function elsewhere(typed: string, known: City[], { countries, mainCities }: WorldContext, { directory, lang }: SuggestionContext): Suggestion[] {
  const key = normalize(typed)
  if (key.length < 3) return []
  const others = countries.filter((country) => country.code !== directory.country.code)
  const byName = others
    .filter((country) => [country.names.pt, country.names.en].some((name) => normalize(name).startsWith(key)))
    .map((country): Suggestion => ({ icon: 'world', label: country.names[lang], typed, action: { type: 'country', country } }))
  const translated = translateCity(key)
  const byCity = others.flatMap((country) =>
    (mainCities[country.code] ?? [])
      .filter(
        ([name, region]) =>
          (normalize(name).startsWith(translated) || cityAliases(name, region).some((other) => other.startsWith(key))) &&
          !known.some((city) => city.key === normalize(name) && city.churches),
      )
      .map(([name, region, lat, lng]): Suggestion => ({
        icon: 'pin',
        label: cityName(name, lang, region),
        typed,
        hint: country.names[lang],
        action: { type: 'country', country, place: { name, region, lat, lng } },
      })),
  )
  return [...byName, ...byCity].slice(0, 3)
}

/** Enquanto a pessoa digita: a frase entendida, cidades, estados, igrejas, jurisdições e outros países. */
export function typedSuggestions(typed: string, world: WorldContext, context: SuggestionContext): SuggestionGroup[] {
  const { directory, cities, t, lang } = context
  const plain = normalize(typed)
  const key = translateCity(plain)
  const groups: SuggestionGroup[] = []

  const found = matchingCities(cities, typed, 4)
  const similar = found.length ? [] : similarCities(cities, key)

  const filters = understand(typed, { directory, cities, postalCodes: context.postalCodes, lang })
  const hasDetail = Boolean(
    filters.days.length ||
    filters.period ||
    filters.organization ||
    filters.tradition ||
    filters.english ||
    filters.place?.postalCode ||
    (filters.place && filters.text),
  )
  if (!hasDetail && filters.place && !found.length && !similar.length) found.push(filters.place as City)
  if (hasDetail) {
    const results = search(filters, directory)
    if (results.length) {
      groups.push({
        title: '',
        items: [
          {
            icon: 'search',
            label: phraseOf(filters, directory, t, lang),
            hint: count(results.length, context),
            strong: true,
            action: { type: 'search', filters, typed },
          },
        ],
      })
      groups.push({
        title: directory.byDiocese ? t.search.dioceses : t.search.churches,
        items: results.slice(0, 3).map(({ item, distance }) => ({
          icon: 'church',
          label: item.name,
          hint: [
            distance != null && distanceLabel(distance, lang, directory.country.miles),
            item.kind === 'diocese' ? organizationShort(directory.organizations.get(item.organization), lang) : scheduleLine(item, t, filters.days),
          ]
            .filter(Boolean)
            .join(' · '),
          action: { type: 'item', item },
        })),
      })
    }
  }

  const regions = directory.regions
    .filter((region) => directory.totals.regions[region.code] && [region.names.pt, region.names.en].some((name) => normalize(name).startsWith(plain)))
    .slice(0, 2)
    .map((region): Suggestion => ({
      icon: 'map',
      label: region.names[lang],
      typed,
      hint: capitalize(regionWord(t.search.region, directory, lang)),
      count: count(directory.totals.regions[region.code]!, context),
      action: { type: 'search', filters: emptyFilters({ region: region.code }), typed: region.names[lang] },
    }))
  groups.push({ title: t.search.cities, items: [...found.map((city) => citySuggestion(city, typed, context)), ...regions] })
  groups.push({ title: t.search.didYouMean, items: similar.map((city) => citySuggestion(city, '', context)) })

  // "trinity new" já acha a Trinity de New York e a de New Haven, antes de a pessoa terminar a cidade.
  const [first = '', last = ''] = [plain.split(' ')[0], plain.split(' ').at(-1)]
  const nearness = ({ nameKey, city }: Item) =>
    nameKey.startsWith(plain) ? 0 : nameKey.includes(plain) ? 1 : 2 + Number(!nameKey.startsWith(first)) + Number(!normalize(city).startsWith(last))
  const byWords = plain.length > 2 && !hasDetail
  const named = directory.items
    .filter((item) => item.nameKey.includes(plain) || (byWords && hasWords(item.haystack, plain)))
    .map((item) => ({ item, rank: nearness(item) }))
    .sort((a, b) => a.rank - b.rank)
  groups.push({
    title: directory.byDiocese ? t.search.dioceses : t.search.churches,
    items: named.slice(0, 4).map(({ item }): Suggestion => ({
      icon: 'church',
      label: item.name,
      typed,
      hint:
        item.kind === 'diocese'
          ? organizationShort(directory.organizations.get(item.organization), lang)
          : `${cityLabel(item, directory, t.church.cityUnknown)} · ${organizationName(directory.organizations.get(item.organization), lang)}`,
      action: { type: 'item', item },
    })),
  })
  if (named.length > 4 && filters.text && !hasDetail) {
    const results = search(filters, directory).length
    if (results > 4)
      groups.at(-1)!.items.push({
        icon: 'search',
        label: phraseOf(filters, directory, t, lang),
        hint: count(results, context),
        action: { type: 'search', filters, typed },
      })
  }

  groups.push({
    title: t.search.organizations,
    items: [...directory.organizations.values()]
      .filter((organization) => !organization.independent)
      .filter((organization) => {
        const names = normalize([organization.names.pt, organization.names.en].join(' '))
        return normalize(organization.acronym).startsWith(plain) || (plain.length > 4 && names.includes(plain))
      })
      .slice(0, 2)
      .map((organization) => ({
        icon: 'list',
        label: organizationName(organization, lang),
        typed,
        hint: organization.descriptions?.[lang],
        action: { type: 'organization', slug: organization.slug },
      })),
  })

  groups.push({ title: t.search.otherCountries, items: elsewhere(typed, cities, world, context) })
  return groups.filter((group) => group.items.length)
}

/** Nada parecido: dois caminhos para não parar aqui. */
export const deadEnd = (context: SuggestionContext): SuggestionGroup[] => [
  { title: '', items: [anotherCountry(context), { icon: 'plus', label: context.t.search.addMissing, action: { type: 'add' } }] },
]
