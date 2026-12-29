import { renderSitemap, SITEMAP_SIZE } from '../../../lib/sitemap'
import type { Lang } from '../../../lib/types'
import { allSitemapUrls } from '../../utils/directory'

/** `/sitemap-diretorio/1.xml`: uma parte das páginas, nos dois idiomas. */
export default defineEventHandler(async (event) => {
  const part = Number(getRouterParam(event, 'part')?.match(/^(\d{1,3})\.xml$/)?.[1] ?? 0)
  const urls = part ? (await allSitemapUrls()).slice((part - 1) * SITEMAP_SIZE, part * SITEMAP_SIZE) : []
  if (!urls.length) throw createError({ statusCode: 404, message: 'Arquivo não encontrado' })
  const { directorySites } = useRuntimeConfig(event).public
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return renderSitemap(urls, directorySites as Record<Lang, string>)
})
