import { renderSitemapIndex } from '../../lib/sitemap'
import type { Lang } from '../../lib/types'
import { allSitemapUrls } from '../utils/directory'

/** Índice dos arquivos com todas as páginas do diretório, direto do banco e renovado a cada hora. */
export default defineEventHandler(async (event) => {
  const { directorySites } = useRuntimeConfig(event).public
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return renderSitemapIndex((await allSitemapUrls()).length, (directorySites as Record<Lang, string>).pt)
})
