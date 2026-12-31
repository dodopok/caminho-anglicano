import { CHOICE_COOKIES, entryCountry, entryLanguage } from '../../lib/entry'
import { oneSite, type Sites } from '../../lib/languages'
import { BASE, pathFor } from '../../lib/routes'

/**
 * A raiz de findanglican.com leva à busca no país e na língua da pessoa. O início do
 * Caminho Anglicano continua sendo o do portal. `/entrada` faz o mesmo em qualquer
 * domínio, para testar numa prévia.
 */
export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]
  if (path !== '/' && path !== '/entrada') return
  const sites = useRuntimeConfig(event).public.directorySites as Sites
  if (path === '/' && (oneSite(sites) || getRequestHost(event, { xForwardedHost: true }) !== new URL(sites.en).host)) return

  const lang = entryLanguage(getCookie(event, CHOICE_COOKIES.lang), getHeader(event, 'accept-language'))
  const country = entryCountry(
    getCookie(event, CHOICE_COOKIES.country),
    { country: getHeader(event, 'x-vercel-ip-country'), region: getHeader(event, 'x-vercel-ip-country-region') },
    await getCountries().catch(() => []),
    lang,
  )
  setHeader(event, 'cache-control', 'private, no-store')
  const query = event.path.slice(path.length)
  const target = country ? pathFor({ view: 'home' }, country, lang) : BASE[lang]
  return sendRedirect(event, `${oneSite(sites) ? '' : sites[lang]}${target}${query}`, 307)
})
