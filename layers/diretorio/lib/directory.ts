import type { Answers, Church, CountryPayload, Diocese, Lang, Organization, PrayerBook, Region, Service, Topic } from './types'
import { normalize } from './normalize'

/** Uma igreja ou uma diocese: o que a busca, o mapa e o quiz mostram. */
export interface Item {
  kind: 'church' | 'diocese'
  /** Único no país; é o que fica guardado em "Salvas". */
  key: string
  slug: string
  name: string
  names?: Diocese['names']
  city?: string
  region?: string
  regions: string[]
  lat: number
  lng: number
  organization: string
  services: Service[]
  /** Sem território fixo e fora do mapa. */
  anywhere: boolean
  closed: boolean
  english: boolean
  church?: Church
  diocese?: Diocese
  /** Texto já normalizado, para a busca por nome. */
  haystack: string
}

/** Totais do país. Vão prontos na página, porque ela recebe só parte das igrejas. */
export interface Totals {
  items: number
  organizations: number
  regions: Record<string, number>
  byOrganization: Record<string, number>
  /** Cidades com mais igrejas: [cidade, estado, quantas]. */
  cities: Array<[string, string, number]>
}

export interface Directory {
  payload: CountryPayload
  lang: Lang
  country: CountryPayload['country']
  regions: Region[]
  /** Onde não há igrejas cadastradas, os itens são as dioceses. */
  byDiocese: boolean
  items: Item[]
  organizations: Map<string, Organization>
  dioceses: Map<string, Diocese>
  books: Map<string, PrayerBook>
  totals: Totals
  /** Só tem os dados de uma página, e não os do país inteiro. */
  partial: boolean
}

export function churchItem(church: Church): Item {
  return {
    kind: 'church',
    key: church.slug,
    slug: church.slug,
    name: church.name,
    city: church.city,
    region: church.region,
    regions: church.region ? [church.region] : [],
    lat: church.lat,
    lng: church.lng,
    organization: church.organization,
    services: (church.services ?? []).filter((service) => service.kind !== 'note'),
    anywhere: false,
    closed: Boolean(church.closed),
    english: church.languages?.includes('en') ?? false,
    church,
    haystack: normalize([church.name, church.address, church.city].join(' ')),
  }
}

export function dioceseItem(diocese: Diocese, lang: Lang): Item {
  const located = diocese.lat != null && diocese.lng != null
  return {
    kind: 'diocese',
    key: `diocese:${diocese.slug}`,
    slug: diocese.slug,
    name: diocese.names[lang],
    names: diocese.names,
    city: diocese.city,
    region: diocese.region,
    regions: diocese.regions ?? (diocese.region ? [diocese.region] : []),
    lat: diocese.lat ?? 0,
    lng: diocese.lng ?? 0,
    organization: diocese.organization,
    services: [],
    anywhere: Boolean(diocese.anywhere) || !located,
    closed: false,
    english: false,
    diocese,
    haystack: normalize([diocese.names.pt, diocese.names.en, diocese.city].join(' ')),
  }
}

function countTotals(items: Item[], organizations: Map<string, Organization>): Totals {
  const regions: Record<string, number> = {}
  const byOrganization: Record<string, number> = {}
  const cities = new Map<string, [string, string, number]>()
  for (const item of items) {
    byOrganization[item.organization] = (byOrganization[item.organization] ?? 0) + 1
    for (const region of item.regions) regions[region] = (regions[region] ?? 0) + 1
    if (!item.city) continue
    const id = `${normalize(item.city)}|${item.region ?? ''}`
    const entry = cities.get(id) ?? [item.city, item.region ?? '', 0]
    entry[2]++
    cities.set(id, entry)
  }
  return {
    items: items.length,
    organizations: Object.keys(byOrganization).filter((slug) => !organizations.get(slug)?.independent).length,
    regions,
    byOrganization,
    cities: [...cities.values()].sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0])),
  }
}

export function createDirectory(payload: CountryPayload, lang: Lang, totals?: Totals): Directory {
  const byDiocese = payload.country.coverage === 2
  const items = byDiocese ? payload.dioceses.map((diocese) => dioceseItem(diocese, lang)) : payload.churches.map(churchItem)
  const organizations = new Map(payload.organizations.map((organization) => [organization.slug, organization]))
  // Quem busca pelo nome da jurisdição também acha as igrejas dela.
  for (const item of items) {
    const organization = organizations.get(item.organization)
    if (organization) item.haystack += ` ${normalize([organization.names.pt, organization.acronym].join(' '))}`
  }
  return {
    payload,
    lang,
    country: payload.country,
    regions: payload.regions,
    byDiocese,
    items,
    organizations,
    dioceses: new Map(payload.dioceses.map((diocese) => [diocese.slug, diocese])),
    books: new Map(payload.books.map((book) => [book.code, book])),
    totals: totals ?? countTotals(items, organizations),
    partial: Boolean(totals),
  }
}

const complete = new WeakMap<CountryPayload, Partial<Record<Lang, Directory>>>()

/** Diretório do país inteiro, montado uma vez para cada idioma. */
export function fullDirectory(payload: CountryPayload, lang: Lang): Directory {
  const byLang = complete.get(payload) ?? {}
  complete.set(payload, byLang)
  return (byLang[lang] ??= createDirectory(payload, lang))
}

export const organizationName = (organization: Organization | undefined, lang: Lang) => organization?.names[lang] ?? ''

/** Nome curto: "IEAB", "Church of England". */
export const organizationShort = (organization: Organization | undefined, lang: Lang) =>
  organization?.short?.[lang] ?? organization?.acronym ?? organizationName(organization, lang)

export function regionName(directory: Directory, code: string | undefined, lang: Lang): string {
  return directory.regions.find((region) => region.code === code)?.names[lang] ?? code ?? ''
}

export function cityLabel(item: Pick<Item, 'city' | 'region'>, directory: Directory, unknown: string): string {
  const region = item.region && item.region !== directory.country.code ? item.region : ''
  if (!item.city) return [region, unknown].filter(Boolean).join(' · ')
  return region ? `${item.city}, ${region}` : item.city
}

/**
 * Respostas de um item, da mais próxima para a mais geral: a própria igreja, a
 * diocese e a jurisdição, sempre dizendo de quem é. Quando a jurisdição responde
 * "varia por diocese" e sabemos a diocese, não sabemos a resposta, e dizemos isso.
 */
export function answersOf(item: Item, directory: Directory): Answers {
  const diocese = item.diocese ?? directory.dioceses.get(item.church?.diocese ?? '')
  const general = directory.organizations.get(item.organization)?.answers ?? {}
  const pick = <T extends Topic>(topic: T): Answers[T] => {
    const own = item.church?.answers?.[topic]
    if (own?.value) return { ...own, level: 'church' }
    const local = diocese?.answers?.[topic]
    if (local) return { ...local, level: 'diocese' }
    const inherited = general[topic]
    if (!inherited || (diocese && inherited.value === 'varies')) return undefined
    return { ...inherited, level: 'organization' }
  }
  return {
    tradition: pick('tradition'),
    worship: pick('worship'),
    emphasis: pick('emphasis'),
    ordination: pick('ordination'),
    marriage: pick('marriage'),
  }
}

/** Jurisdições em ordem de tamanho; as independentes ficam por último. */
export function sortedOrganizations(directory: Directory): Organization[] {
  const count = (organization: Organization) => directory.totals.byOrganization[organization.slug] ?? 0
  return [...directory.organizations.values()].sort((a, b) => Number(a.independent ?? 0) - Number(b.independent ?? 0) || count(b) - count(a))
}

/** Tem ao menos um perfil que ainda não foi conferido. */
export const hasDrafts = (directory: Directory) =>
  [...directory.organizations.values()].some((organization) => Object.values(organization.answers).some((answer) => answer?.status === 'proposed'))
