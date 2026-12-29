import { renderSitemap, sitemapUrls } from '../../lib/sitemap'
import type { Lang } from '../../lib/types'
import { getCountries, getCountry } from '../utils/directory'

/** Todas as páginas do diretório, nos dois idiomas, direto do banco e renovado a cada hora. */
export default defineEventHandler(async (event) => {
  const countries = await getCountries()
  const detailed = countries.filter((country) => country.coverage > 1)
  const payloads = await Promise.all(detailed.map((country) => getCountry(country.code)))
  const { directorySites } = useRuntimeConfig(event).public
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return renderSitemap(
    sitemapUrls(
      countries,
      payloads.filter((payload) => payload !== null),
    ),
    directorySites as Record<Lang, string>,
  )
})
