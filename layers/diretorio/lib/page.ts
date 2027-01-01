import { byCountryName, fullDirectory, type Directory, type Item, type Totals } from './directory'
import { gridPoints, hasManyChurches } from './brief'
import { mainBooks } from './main-service'
import { bookFor } from './ordo'
import { distanceKm } from './geo'
import { MAX_LISTED, type CountryPresence } from './abroad'
import { citySlug, type DirectoryRoute } from './routes'
import type { Church, CountryPayload, CountrySummary, Diocese, Lang } from './types'

/**
 * Cada página leva só o que mostra: a página de uma igreja tem ela, a jurisdição e
 * as vizinhas, no mesmo formato do país inteiro, para os componentes servirem aos dois.
 */
export interface PageData {
  route: DirectoryRoute | { view: 'missing' }
  payload: CountryPayload
  totals: Totals
  /** Cidade da página de localidade, com a grafia dos dados. */
  city?: string
  /** Outros países, para o início. */
  elsewhere?: CountrySummary[]
  /** Mapa do início onde há igrejas demais para um ponto cada: [latitude, longitude, quantas]. */
  points?: Array<[number, number, number]>
  /** Jurisdição grande demais para listar as igrejas: quantas em cada estado. */
  regionCounts?: Array<[string, number]>
  /** Na página de uma jurisdição: ela em todos os países. Só o servidor preenche. */
  presence?: CountryPresence[]
}

/** Só o que um cartão mostra. */
function cardChurch({
  id,
  fromSite,
  slug,
  name,
  number,
  city,
  region,
  address,
  lat,
  lng,
  organization,
  diocese,
  services,
  closed,
  unplaced,
  area,
  languages,
}: Church): Church {
  return { id, fromSite, slug, name, number, city, region, address, lat, lng, organization, diocese, services, closed, unplaced, area, languages }
}

const cardDiocese = ({ slug, organization, names, city, lat, lng, region, regions, anywhere, answers }: Diocese): Diocese => ({
  slug,
  organization,
  names,
  city,
  lat,
  lng,
  region,
  regions,
  anywhere,
  answers,
})

const nearest = (item: Item, directory: Directory, limit: number) =>
  directory.items
    .filter((other) => other.key !== item.key && !other.anywhere && !other.closed)
    .map((other) => ({ other, distance: distanceKm(item, other) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map((entry) => entry.other)

/**
 * No país grande a página é montada com as igrejas resumidas; aqui cada uma recebe a ficha
 * completa (`complete`, de `lib/dataset.ts`): a da página inteira, e as outras só com o que o cartão mostra.
 */
export async function completePage(page: PageData, complete: (churches: Church[]) => Promise<Church[]>): Promise<PageData> {
  if (!page.payload.churches.length) return page
  const churches = await complete(page.payload.churches)
  const whole = page.route.view === 'church' ? 1 : 0
  return { ...page, payload: { ...page.payload, churches: churches.map((church, at) => (at < whole ? church : cardChurch(church))) } }
}

/**
 * Só na resposta da ficha, depois de completar a igreja (que pode ter livro próprio).
 * Ao abrir uma vizinha, openItem carrega o país antes de mostrar a folha.
 */
export function compactChurchPage(page: PageData, lang: Lang): PageData {
  if (page.route.view !== 'church') return page
  const { payload, totals } = page
  const [church, ...near] = payload.churches
  if (!church) return page
  const directory = fullDirectory(payload, lang)
  const book = bookFor(directory, church.organization, mainBooks(church))?.book
  // Preserva o livro original também quando bookFor prefere outra tradução dele.
  const organization = directory.organizations.get(church.organization)
  const own = [...mainBooks(church), ...(organization?.books ?? [])].find((code) => directory.books.has(code))
  return {
    ...page,
    totals: { ...totals, cities: [], regions: {}, byOrganization: {} },
    payload: {
      ...payload,
      regions: payload.regions.filter((region) => region.code === church.region),
      organizations: organization ? [organization] : [],
      books: payload.books.filter((entry) => entry.code === book?.code || entry.code === own),
      churches: [church, ...near.map(({ number, slug, name, lat, lng, organization }) => ({ number, slug, name, lat, lng, organization }))],
    },
  }
}

export interface PageSource {
  payload: CountryPayload
  countries: CountrySummary[]
  lang: Lang
}

const ELSEWHERE = ['US', 'ENG', 'PT', 'BR', 'CA', 'AU', 'ZA']

/** Monta a página, ou `null` quando o endereço não existe. */
export function buildPage(route: DirectoryRoute, { payload, countries, lang }: PageSource): PageData | null {
  const full = fullDirectory(payload, lang)
  const { totals } = full
  const page = (over: Partial<CountryPayload>, extra: Partial<PageData> = {}): PageData => ({
    route,
    totals: { ...totals, cities: totals.cities.slice(0, 12) },
    payload: { country: payload.country, regions: payload.regions, organizations: [], dioceses: [], churches: [], books: payload.books, ...over },
    ...extra,
  })
  const only = (items: Item[]): Partial<CountryPayload> => ({
    churches: items.flatMap((item) => (item.church ? [cardChurch(item.church)] : [])),
    dioceses: items.flatMap((item) => (item.diocese ? [cardDiocese(item.diocese)] : [])),
    organizations: payload.organizations.filter((organization) => items.some((item) => item.organization === organization.slug)),
  })

  switch (route.view) {
    case 'home':
      return page(
        {
          organizations: payload.organizations,
          dioceses: payload.dioceses
            .filter((diocese) => full.byDiocese || diocese.profile)
            .map((diocese) => ({ ...cardDiocese(diocese), answers: undefined, profile: diocese.profile })),
        },
        {
          ...(hasManyChurches(payload) && { points: gridPoints(payload.churches) }),
          elsewhere: ELSEWHERE.flatMap((code) => countries.find((entry) => entry.code === code && code !== payload.country.code) ?? [])
            .slice(0, 6)
            .sort(byCountryName(lang)),
        },
      )
    case 'organizations':
      return page({
        organizations: payload.organizations,
        dioceses: payload.dioceses.map((diocese) => ({ ...cardDiocese(diocese), profile: diocese.profile })),
      })
    case 'search':
    case 'quiz':
    case 'add':
    case 'brand':
    case 'data':
    case 'policy':
    case 'corrections':
    case 'terms':
      return page({ organizations: payload.organizations })

    case 'organization': {
      const organization = payload.organizations.find((entry) => entry.slug === route.slug)
      if (!organization) return null
      const items = full.items.filter((item) => item.organization === organization.slug)
      const dioceses = payload.dioceses.filter((diocese) => diocese.organization === organization.slug)
      const large = items.length > MAX_LISTED
      const regionCounts = new Map<string, number>()
      if (large) for (const item of items) if (item.region) regionCounts.set(item.region, (regionCounts.get(item.region) ?? 0) + 1)
      return page(
        {
          ...only(large ? [] : items),
          organizations: [organization],
          dioceses: dioceses.map((diocese) => ({ ...cardDiocese(diocese), website: diocese.website })),
        },
        large ? { regionCounts: [...regionCounts] } : {},
      )
    }

    case 'church': {
      const church = payload.churches.find((entry) => entry.slug === route.slug)
      if (!church) return null
      const item = full.items.find((entry) => entry.church === church)!
      const near = nearest(item, full, 4)
      return {
        ...page({
          ...only(near),
          churches: [church, ...near.map((other) => cardChurch(other.church!))],
          organizations: payload.organizations.filter((entry) => entry.slug === church.organization || near.some((other) => other.organization === entry.slug)),
          dioceses: payload.dioceses.filter((diocese) => diocese.slug === church.diocese),
        }),
        route: { view: 'church', organization: church.organization, slug: church.slug },
      }
    }

    case 'diocese': {
      const diocese = payload.dioceses.find((entry) => entry.slug === route.slug)
      if (!diocese) return null
      const item = full.dioceseItems.find((entry) => entry.diocese === diocese)
      if (!full.byDiocese) {
        const churches = full.items.filter((entry) => entry.church?.diocese === diocese.slug)
        return page({ ...only(churches), dioceses: [diocese], organizations: payload.organizations.filter((entry) => entry.slug === diocese.organization) })
      }
      const near = item && !item.anywhere ? nearest(item, full, 4) : []
      return page({
        dioceses: [diocese, ...near.flatMap((other) => (other.diocese ? [cardDiocese(other.diocese)] : []))],
        organizations: payload.organizations.filter((entry) => entry.slug === diocese.organization || near.some((other) => other.organization === entry.slug)),
      })
    }

    case 'place': {
      const inRegion = route.region ? full.items.filter((item) => item.regions.includes(route.region!)) : full.items
      if (!route.city) return route.region && inRegion.length ? page(only(inRegion)) : null
      if (full.byDiocese) return null
      const inCity = inRegion.filter((item) => item.city && citySlug(item.city) === route.city)
      if (!inCity.length) return null
      const city = inCity[0]!.city!
      const others = full.items.filter((item) => !inCity.includes(item) && !item.closed && distanceKm(item, inCity[0]!) <= 100)
      const around = nearest(inCity[0]!, { ...full, items: [inCity[0]!, ...others] }, 6)
      return { ...page(only([...inCity, ...around]), { city }), route: { view: 'place', region: route.region, city: route.city } }
    }
  }
}
