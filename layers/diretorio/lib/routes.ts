import { slugify as citySlug } from '../../localizador/utils/slug'
import { eachLanguage, LANGUAGES } from './languages'
import { slugify } from './normalize'
import type { Country, CountrySummary, Lang, Region } from './types'

/**
 * Endereços do site. O português mantém os que o Google já conhece
 * (`/igrejas/iab/...`, `/igrejas/localidade/pe`), por isso o Brasil não aparece
 * no caminho; o inglês e o espanhol sempre dizem o país, menos no início.
 */

/** Sobre os dados, política editorial, correções, termos e privacidade: iguais em qualquer país. */
export const INFO_VIEWS = ['data', 'policy', 'corrections', 'terms'] as const
export type InfoView = (typeof INFO_VIEWS)[number]

export type ToolView = 'home' | 'search' | 'quiz' | 'organizations' | 'add' | 'brand' | InfoView

/** Páginas que valem para o site todo: o endereço que conta para o Google é um só, sem país. */
export const isGlobal = (view: string): view is InfoView | 'brand' => view === 'brand' || (INFO_VIEWS as readonly string[]).includes(view)

export type DirectoryRoute =
  | { view: ToolView }
  | { view: 'organization'; slug: string }
  | { view: 'church'; organization: string; slug: string }
  | { view: 'diocese'; slug: string }
  | { view: 'place'; region?: string; city?: string }

export type RouteCountry = Pick<Country, 'code' | 'slug' | 'slugEn'> & { names?: Partial<Country['names']> }

export const DEFAULT_COUNTRY: Record<Lang, string> = { pt: 'BR', en: 'US', es: 'ES' }

export const BASE: Record<Lang, string> = { pt: '/igrejas', en: '/churches', es: '/iglesias' }

/** Idioma de um endereço do diretório; `undefined` fora dele. */
export const languageOf = (path: string): Lang | undefined => LANGUAGES.find((lang) => path === BASE[lang] || path.startsWith(`${BASE[lang]}/`))

const WORDS: Record<Lang, Record<Exclude<ToolView, 'home'> | 'place' | 'dioceses', string>> = {
  pt: {
    search: 'busca',
    quiz: 'questionario',
    organizations: 'jurisdicoes',
    add: 'cadastrar',
    brand: 'identidade',
    data: 'sobre-os-dados',
    policy: 'politica-editorial',
    corrections: 'correcoes',
    terms: 'termos-e-privacidade',
    place: 'localidade',
    dioceses: 'dioceses',
  },
  en: {
    search: 'find',
    quiz: 'quiz',
    organizations: 'churches-compared',
    add: 'add-a-church',
    brand: 'brand',
    data: 'about-the-data',
    policy: 'editorial-policy',
    corrections: 'corrections',
    terms: 'terms-and-privacy',
    place: 'in',
    dioceses: 'dioceses',
  },
  es: {
    search: 'buscar',
    quiz: 'test',
    organizations: 'jurisdicciones',
    add: 'anadir-iglesia',
    brand: 'identidad',
    data: 'sobre-los-datos',
    policy: 'politica-editorial',
    corrections: 'correcciones',
    terms: 'terminos-y-privacidad',
    place: 'en',
    dioceses: 'diocesis',
  },
}

/** O endereço que conta para o Google, em cada idioma, de uma página que vale para o site todo. */
export const globalPaths = (view: InfoView | 'brand'): Record<Lang, string> => eachLanguage((lang) => `${BASE[lang]}/${WORDS[lang][view]}`)

/** Em espanhol o endereço sai do próprio nome ("reino-unido", "sudafrica"): o banco só guarda os outros dois. */
export const countrySlug = (country: RouteCountry, lang: Lang) =>
  lang === 'pt' ? country.slug : (lang === 'es' && slugify(country.names?.es ?? '')) || country.slugEn

/** A mesma página em cada língua. */
export const pathsFor = (route: DirectoryRoute, country: RouteCountry, regions: Region[] = []): Record<Lang, string> =>
  eachLanguage((lang) => pathFor(route, country, lang, regions))

/** Os estados do Brasil usam a sigla, que já está nos endereços de hoje; os outros, o nome. */
export const regionSlug = (region: Region, countryCode: string, lang: Lang) => (countryCode === 'BR' ? region.code.toLowerCase() : slugify(region.names[lang]))

export function pathFor(route: DirectoryRoute, country: RouteCountry, lang: Lang, regions: Region[] = []): string {
  const words = WORDS[lang]
  const byDefault = country.code === DEFAULT_COUNTRY[lang]
  const root = byDefault ? BASE[lang] : `${BASE[lang]}/${countrySlug(country, lang)}`
  const inside = byDefault && lang === 'pt' ? BASE[lang] : `${BASE[lang]}/${countrySlug(country, lang)}`
  switch (route.view) {
    case 'home':
      return root
    case 'organization':
      return `${inside}/${route.slug}`
    case 'church':
      return `${inside}/${route.organization}/${route.slug}`
    case 'diocese':
      return `${inside}/${words.dioceses}/${route.slug}`
    case 'place': {
      const region = regions.find((entry) => entry.code === route.region)
      return [inside, words.place, region && regionSlug(region, country.code, lang), route.city && citySlug(route.city)].filter(Boolean).join('/')
    }
    default:
      return `${root}/${words[route.view]}`
  }
}

export interface ParsedPath {
  countryCode: string
  /** O que sobra depois do país; `null` quando o caminho não existe. */
  rest: string[]
}

/** Separa o país do resto. Um país tem precedência sobre uma jurisdição de mesmo nome. */
export function splitCountry(segments: string[], lang: Lang, countries: CountrySummary[]): ParsedPath {
  const [first, ...rest] = segments.map((segment) => segment.toLowerCase()).filter(Boolean)
  const country = first && countries.find((entry) => countrySlug(entry, lang) === first || LANGUAGES.some((other) => countrySlug(entry, other) === first))
  if (country) return { countryCode: country.code, rest }
  return { countryCode: DEFAULT_COUNTRY[lang], rest: first ? [first, ...rest] : [] }
}

const findRegion = (text: string, lang: Lang, countryCode: string, regions: Region[]) =>
  regions.find((entry) => entry.code.toLowerCase() === text || regionSlug(entry, countryCode, lang) === text)

/** O que o resto do caminho quer mostrar. Quem confere se existe é o servidor. */
export function parseRest(rest: string[], lang: Lang, countryCode: string, regions: Region[]): DirectoryRoute | null {
  const words = WORDS[lang]
  if (!rest.length) return { view: 'home' }
  const [first, second, third] = rest as [string, string?, string?]
  if (rest.length === 1) {
    const tool = (['search', 'quiz', 'organizations', 'add', 'brand', ...INFO_VIEWS] as const).find((view) => words[view] === first)
    if (tool) return { view: tool }
    return first === words.place || first === words.dioceses ? null : { view: 'organization', slug: first }
  }
  if (first === words.dioceses) return rest.length === 2 ? { view: 'diocese', slug: second! } : null
  if (first === words.place) {
    const region = findRegion(second!, lang, countryCode, regions)
    if (region) return rest.length <= 3 ? { view: 'place', region: region.code, city: third } : null
    return rest.length === 2 ? { view: 'place', city: second } : null
  }
  return rest.length === 2 ? { view: 'church', organization: first, slug: second! } : null
}

/**
 * O lugar de cima de uma localidade que não existe: a cidade leva ao estado, e o estado ao
 * país. Endereços antigos traziam cidade escrita errada ("PE" em Pernambuco), e alguns
 * ainda estão no Google.
 */
export function placeAbove(rest: string[], lang: Lang, countryCode: string, regions: Region[]): DirectoryRoute | null {
  const [first, second, third] = rest
  if (first !== WORDS[lang].place || !second) return null
  const region = findRegion(second, lang, countryCode, regions)
  return region && third ? { view: 'place', region: region.code } : { view: 'home' }
}

/** Para onde vai o antigo `/localizador`, que aceitava `?jurisdicao=<sigla>`. */
export function oldFinderPath(query: Record<string, unknown>): string {
  const { jurisdicao, ...others } = query
  const slug = typeof jurisdicao === 'string' && /^[a-z0-9-]+$/i.test(jurisdicao) ? `/${jurisdicao.toLowerCase()}` : ''
  // `cadastrar` e `avisar` abrem a janela em qualquer página do site.
  const kept = ['cadastrar', 'avisar'].filter((name) => name in others)
  return `${BASE.pt}${slug}${kept.length ? `?${kept.join('&')}` : ''}`
}

export { citySlug }
