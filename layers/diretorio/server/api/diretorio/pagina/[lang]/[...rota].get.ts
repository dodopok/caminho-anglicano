import { buildPage, compactChurchPage, completePage, type PageData } from '../../../../../lib/page'
import { parseRest, pathFor, placeAbove, splitCountry, type DirectoryRoute } from '../../../../../lib/routes'
import type { PageResponse } from '../../../../../lib/response'
import type { CountryPayload, Lang } from '../../../../../lib/types'
import { findChurch, getCountries, getCountry, getPresence } from '../../../../utils/directory'

/**
 * Resolve o endereço de uma página do diretório e devolve só os dados dela. Quem
 * sabe se a igreja, a cidade ou o país existe é este ponto; a página só mostra.
 */
export default defineEventHandler(async (event): Promise<PageResponse> => {
  const lang = getRouterParam(event, 'lang') as Lang
  if (lang !== 'pt' && lang !== 'en') throw createError({ statusCode: 404, message: 'Idioma não encontrado' })
  // "_" é o início: uma rota precisa de ao menos um pedaço depois do idioma.
  const segments = (getRouterParam(event, 'rota', { decode: true }) ?? '').split('/').filter((segment) => segment && segment !== '_')

  const countries = await getCountries()
  const { countryCode, rest } = splitCountry(segments, lang, countries)
  const country = await getCountry(countryCode)
  if (!country) throw createError({ statusCode: 503, message: 'Diretório indisponível' })
  const { payload } = country

  const route = parseRest(rest, lang, countryCode, payload.regions)
  const page = route && buildPage(route, { payload, countries, lang })
  if (page && route.view === 'organization') page.presence = await getPresence(route.slug)
  if (page) return respond(compactChurchPage(await completePage(page, country.complete), lang), page.route as DirectoryRoute, payload)

  // A igreja existe com outra jurisdição ou em outro país: leva para a página certa.
  if (route?.view === 'church') {
    const found = await findChurch(route.slug)
    const other = found && (await getCountry(found.country))?.payload
    const church = other?.churches.find((entry) => entry.slug === found!.slug)
    if (other && church) {
      return { redirect: pathFor({ view: 'church', organization: church.organization, slug: church.slug }, other.country, lang, other.regions) }
    }
  }

  const above = placeAbove(rest, lang, countryCode, payload.regions)
  if (above) return { redirect: pathFor(above, payload.country, lang, payload.regions) }

  const missing = buildPage({ view: 'add' }, { payload, countries, lang })!
  return respond({ ...missing, route: { view: 'missing' } }, { view: 'home' }, payload)
})

function respond(page: PageData, route: DirectoryRoute, { country, regions }: CountryPayload): PageResponse {
  return { page, paths: { pt: pathFor(route, country, 'pt', regions), en: pathFor(route, country, 'en', regions) } }
}
