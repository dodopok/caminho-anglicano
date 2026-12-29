import { buildPage } from '../lib/page'
import type { PageResponse } from '../lib/response'
import { languageOf, parseRest, pathFor, splitCountry, type DirectoryRoute } from '../lib/routes'
import type { Lang } from '../lib/types'

/** Trechos do endereço depois de `/igrejas` ou `/churches`. */
export const directorySegments = (rota: unknown) => [rota ?? []].flat().filter(Boolean) as string[]

/**
 * Dados de uma página do diretório. No aparelho, se o país já foi baixado, a página é
 * montada ali mesmo, sem esperar a rede.
 */
export async function fetchDirectoryPage(lang: Lang, segments: string[]): Promise<PageResponse> {
  const path = `${lang}/${segments.map(encodeURIComponent).join('/') || '_'}`
  const request = () => $fetch<PageResponse>(`/api/diretorio/pagina/${path}`)
  if (import.meta.server) return request()
  return buildLocally(lang, segments) ?? once(`page-${path}`, request)
}

function buildLocally(lang: Lang, segments: string[]): PageResponse | null {
  const countries = loadedCountries()
  if (!countries) return null
  const { countryCode, rest } = splitCountry(segments, lang, countries)
  const payload = loadedCountry(countryCode)
  if (!payload) return null
  const route = parseRest(rest, lang, countryCode, payload.regions)
  // Do país grande o aparelho só tem o resumo de cada igreja: a página dela vem do servidor, com tudo.
  if (payload.brief && route?.view === 'church') return null
  const page = route && buildPage(route, { payload, countries, lang })
  if (!page) return null
  const target = page.route as DirectoryRoute
  return { page, paths: { pt: pathFor(target, payload.country, 'pt', payload.regions), en: pathFor(target, payload.country, 'en', payload.regions) } }
}

/** Página pedida pelo dedo que acabou de encostar no link, antes de o toque terminar. */
export function warmDirectoryPage(path: string) {
  const lang = languageOf(path)
  if (!lang) return
  const segments = directorySegments(decodeURI(path).split('/').slice(2))
  const countries = loadedCountries()
  if (countries && loadedCountry(splitCountry(segments, lang, countries).countryCode)) return
  void fetchDirectoryPage(lang, segments).catch(() => null)
}

/** Dados que a navegação já buscou e a página ainda vai mostrar, por endereço. */
const arrivals = new Map<string, PageResponse>()
export const deliverPage = (path: string, response: PageResponse) => void arrivals.set(path, response)
export function takePage(path: string): PageResponse | undefined {
  const response = arrivals.get(path)
  arrivals.clear()
  return response
}

/** Endereço certo da página, quando não é o pedido: grafia antiga, maiúsculas, país repetido. */
export function rightAddress(response: PageResponse, lang: Lang, path: string): string | null {
  const address = 'redirect' in response ? response.redirect : response.page.route.view === 'missing' ? null : response.paths[lang]
  const bare = (value: string) => decodeURI(value).replace(/\/$/, '')
  return address && bare(path) !== bare(address) ? address : null
}
