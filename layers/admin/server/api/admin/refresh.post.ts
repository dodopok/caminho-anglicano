import { REFRESH_HEADER, refreshToken } from '../../../../diretorio/lib/refresh'
import { pathFor } from '../../../../diretorio/lib/routes'
import type { CountrySummary, Lang } from '../../../../diretorio/lib/types'
import type { PanelChurch } from '../../../lib/types'
import { refreshBody } from '../../utils/panelSchemas'

/**
 * Refaz agora a página de uma igreja, nas duas línguas. Sem isto, a Vercel mostraria a guardada
 * por 24 horas ou mais; as listas e os mapas seguem nesse ritmo, para não refazer centenas de páginas.
 */
export default defineEventHandler(async (event) => {
  const { country: code, slug } = await bodyOf(event, refreshBody)
  const { supabaseServiceKey, public: { directorySites } } = useRuntimeConfig(event)
  const sites = directorySites as Record<Lang, string>
  const [countries, church] = await Promise.all([
    callPanel<CountrySummary[]>('directory_countries'),
    callPanel<PanelChurch | null>('directory_panel_church', { p_slug: slug }),
  ])
  const country = countries.find((entry) => entry.code === code)
  if (!country || !church) throw createError({ statusCode: 404, message: 'Não encontrei esta igreja.' })

  // Fora da produção as duas línguas ficam no endereço em que o painel está aberto.
  const here = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  const site = (lang: Lang) => (sites.pt === sites.en ? here : sites[lang])
  const page = (lang: Lang) => pathFor({ view: 'church', organization: church.record.organization, slug: church.slug }, country, lang)
  const data = (lang: Lang) => `/api/diretorio/pagina/${lang}/${page(lang).split('/').slice(2).join('/')}`
  const urls = [
    ...(['pt', 'en'] as const).flatMap((lang) => [site(lang) + page(lang), site(lang) + data(lang)]),
    `${site('pt')}/api/diretorio/igreja/${code}/${church.slug}`,
    `${site('pt')}/api/diretorio/pais/${code}`,
  ]
  const headers = { [REFRESH_HEADER]: refreshToken(supabaseServiceKey as string) }
  const answers = await Promise.allSettled(urls.map((url) => $fetch.raw(url, { headers, redirect: 'manual', ignoreResponseError: true, responseType: 'text', timeout: 25_000 })))
  // A igreja que saiu do site responde 404 ou leva a outra: também é a página nova.
  const refreshed = answers.filter((answer) => answer.status === 'fulfilled' && answer.value.status < 500).length
  return { refreshed, total: urls.length, url: site('pt') + page('pt') }
})
