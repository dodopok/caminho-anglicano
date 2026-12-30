import type { H3Event } from 'h3'
import { REFRESH_HEADER, refreshToken } from '../../../diretorio/lib/refresh'
import { pathFor, type RouteCountry } from '../../../diretorio/lib/routes'
import type { Lang } from '../../../diretorio/lib/types'
import type { PanelChurch } from '../../lib/types'

type ChurchRef = Pick<PanelChurch, 'slug' | 'record' | 'status' | 'country'>

/** A ficha e a resposta usada na navegação têm caches próprios. A jurisdição faz parte do endereço. */
export function churchTargets(sites: Record<Lang, string>, country: RouteCountry, church: ChurchRef, previous?: string) {
  const urls = new Set<string>()
  for (const organization of new Set([church.record.organization, previous])) {
    if (!organization) continue
    for (const lang of ['pt', 'en'] as const) {
      const path = pathFor({ view: 'church', organization, slug: church.slug }, country, lang)
      urls.add(sites[lang] + path)
      urls.add(`${sites[lang]}/api/diretorio/pagina/${lang}/${path.split('/').slice(2).join('/')}`)
    }
  }
  urls.add(`${sites.pt}/api/diretorio/igreja/${country.code}/${church.slug}`)
  urls.add(`${sites.pt}/api/diretorio/pais/${country.code}`)
  return [...urls]
}

export async function refreshChurch(event: H3Event, church: ChurchRef, previous?: string) {
  const { supabaseServiceKey, public: { directorySites } } = useRuntimeConfig(event)
  const sites = directorySites as Record<Lang, string>
  // Nunca envie o segredo a um Host recebido na requisição ou ao destino de um redirecionamento.
  if (!supabaseServiceKey || sites.pt === sites.en) throw createError({ statusCode: 503, message: 'Revalidação disponível em produção.' })
  const countries = await callPanel<RouteCountry[]>('directory_countries')
  const country = countries.find((entry) => entry.code === church.country)
  if (!country) throw createError({ statusCode: 404, message: 'País não encontrado.' })
  const urls = churchTargets(sites, country, church, previous)
  const headers = { [REFRESH_HEADER]: refreshToken(supabaseServiceKey as string) }
  const answers = await Promise.allSettled(urls.map((url) => $fetch.raw(url, {
    headers, redirect: 'manual', ignoreResponseError: true, responseType: 'text', timeout: 15_000, retry: 0,
  })))
  const current = new Set(churchTargets(sites, country, church))
  const failed = urls.filter((url, index) => {
    const answer = answers[index]
    if (answer?.status !== 'fulfilled') return true
    const status = answer.value.status
    if (status === 200) return false
    // Uma remoção ou troca de endereço pode legitimamente gerar 404 ou redirecionamento.
    const removed = church.status !== 'open' && !url.includes('/api/diretorio/pais/')
    return (!removed && current.has(url)) || ![301, 302, 307, 308, 404].includes(status)
  })
  if (failed.length) console.warn('Falha ao revalidar o diretório', failed)
  return { refreshed: urls.length - failed.length, total: urls.length, url: urls[0] }
}

/** O banco já confirmou a alteração. Uma falha de cache não deve repetir a gravação. */
export function scheduleChurchRefresh(event: H3Event, church: ChurchRef, previous?: string) {
  if (process.env.VERCEL_ENV !== 'production') return
  event.waitUntil(refreshChurch(event, church, previous).catch(() => {
    console.warn('Não foi possível solicitar a revalidação da igreja', church.slug)
  }))
}
