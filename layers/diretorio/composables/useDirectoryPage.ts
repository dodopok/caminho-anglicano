import { buildPage } from '../lib/page'
import type { PageResponse } from '../lib/response'
import { parseRest, pathFor, splitCountry, type DirectoryRoute } from '../lib/routes'
import type { Lang } from '../lib/types'

/**
 * Dados de uma página do diretório. No aparelho, se o país já foi baixado, a página é
 * montada ali mesmo, sem esperar a rede.
 */
export async function fetchDirectoryPage(lang: Lang, segments: string[]): Promise<PageResponse> {
  if (import.meta.client) {
    const local = await buildLocally(lang, segments)
    if (local) return local
  }
  return $fetch<PageResponse>(`/api/diretorio/pagina/${lang}/${segments.map(encodeURIComponent).join('/') || '_'}`)
}

async function buildLocally(lang: Lang, segments: string[]): Promise<PageResponse | null> {
  const countries = await loadedCountries()
  if (!countries) return null
  const { countryCode, rest } = splitCountry(segments, lang, countries)
  const payload = await loadedCountry(countryCode)
  if (!payload) return null
  const route = parseRest(rest, lang, countryCode, payload.regions)
  const page = route && buildPage(route, { payload, countries, lang })
  if (!page) return null
  const target = page.route as DirectoryRoute
  return { page, paths: { pt: pathFor(target, payload.country, 'pt', payload.regions), en: pathFor(target, payload.country, 'en', payload.regions) } }
}
