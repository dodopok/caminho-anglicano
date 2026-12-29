import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database'
import { churchSitemapUrls, renderSitemap, type SitemapChurchRow } from '../utils/churchSitemap'

/**
 * Sitemap das igrejas, jurisdições, estados e cidades, direto do banco. Separado do
 * /sitemap.xml porque aquele é gerado no build: uma igreja aprovada hoje só entraria
 * nele no próximo deploy. Os dois estão no robots.txt.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  const supabase = createClient<Database>(
    config.public.supabaseUrl,
    config.supabaseServiceKey as string
  )

  const { data, error } = await supabase
    .from('churches')
    .select('slug, city, state, updated_at, jurisdiction:jurisdictions(slug)')
    .order('slug')

  if (error) {
    console.error('Error building churches sitemap:', error)
    throw createError({ statusCode: 503, message: 'Erro ao montar o sitemap das igrejas' })
  }

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return renderSitemap(churchSitemapUrls(data as unknown as SitemapChurchRow[]))
})
