import { DEFAULT_COUNTRY, pathFor, type RouteCountry } from './routes'
import { COUNTRY_TIMEZONES } from './timezones'
import type { Lang } from './types'

/**
 * A entrada do site: `findanglican.com/`, `/igrejas` e `/churches`. Só ela procura o país e
 * a língua da pessoa; qualquer outro endereço abre exatamente o que o link mostra. O que a
 * pessoa escolheu à mão fica guardado e vale mais que o que dá para deduzir.
 */

/** Cookies da escolha, para o servidor saber dela na raiz do domínio. */
export const CHOICE_COOKIES = { country: 'dir-country', lang: 'dir-lang' } as const

export const isEntry = (path: string) => path === '/igrejas' || path === '/churches'

/** Entre português e inglês, a língua que o navegador põe primeiro; sem nenhuma das duas, inglês. */
export function entryLanguage(chosen: string | undefined, acceptLanguage = ''): Lang {
  if (chosen === 'pt' || chosen === 'en') return chosen
  const wanted = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag = '', ...options] = part.trim().toLowerCase().split(';')
      const weight = Number(options.find((option) => option.trim().startsWith('q='))?.split('=')[1] ?? 1)
      return { lang: tag.split('-')[0], weight: Number.isNaN(weight) ? 0 : weight }
    })
    .filter(({ lang, weight }) => (lang === 'pt' || lang === 'en') && weight > 0)
    .sort((a, b) => b.weight - a.weight)
  return wanted[0]?.lang === 'pt' ? 'pt' : 'en'
}

/** O Reino Unido tem três igrejas anglicanas no site, e a da Irlanda atende o Norte. */
const BRITISH: Record<string, string> = { SCT: 'SCT', WLS: 'WLS', NIR: 'IE' }
/** Territórios que o site mostra junto com o país. */
const TERRITORIES: Record<string, string> = { GU: 'US', AS: 'US', MP: 'US' }

/** O país da conexão, se o site o tiver; senão, o padrão da língua. */
export function entryCountry<T extends RouteCountry>(
  chosen: string | undefined,
  connection: { country?: string; region?: string },
  countries: T[],
  lang: Lang,
): T | undefined {
  const byCode = (code: string | undefined) => countries.find((entry) => entry.code === code)
  const { country = '', region = '' } = connection
  const detected = country === 'GB' ? (BRITISH[region] ?? 'ENG') : (TERRITORIES[country] ?? country)
  return byCode(chosen) ?? byCode(detected) ?? byCode(DEFAULT_COUNTRY[lang])
}

/** Quem lê o site para um buscador ou uma prévia de link vê a página como ela é. */
const READERS = 'bot|crawl|spider|slurp|google-|mediapartners|lighthouse|facebookexternal|whatsapp|preview|headless|gpt|claude|perplexity'

/**
 * Vai no começo de `/igrejas` e `/churches`, que ficam em cache e são iguais para todos: leva
 * ao país escolhido antes ou ao do fuso do aparelho, antes de desenhar a página. Não mexe com
 * quem já está usando o site, nem com quem trocou de língua e veio do outro domínio.
 */
export function entryScript(countries: RouteCountry[], lang: Lang, otherSite: string): string {
  const others = countries
    .filter((country) => country.code !== DEFAULT_COUNTRY[lang])
    .map((country) => [country.code, pathFor({ view: 'home' }, country, lang), ` ${COUNTRY_TIMEZONES[country.code] ?? ''} `])
  const data = [others, DEFAULT_COUNTRY[lang], READERS, otherSite].map((value) => JSON.stringify(value).replace(/</g, '\\u003c')).join(',')
  return `(function(all,home,readers,other){try{
if(RegExp(readers,'i').test(navigator.userAgent))return
var from=document.referrer&&new URL(document.referrer)
if(from&&(from.origin===location.origin?/^\\/(igrejas|churches)/.test(from.pathname):from.origin===other))return
var kept=null;try{kept=JSON.parse(localStorage.getItem('dir-country'))}catch(e){}
if(kept===home)return
var zone=' '+Intl.DateTimeFormat().resolvedOptions().timeZone+' '
var found=all.find(function(c){return c[0]===kept})||all.find(function(c){return c[2].indexOf(zone)>=0})
if(found)location.replace(found[1]+location.search+location.hash)
}catch(e){}})(${data})`
}

export interface EdgeRoute {
  src: string
  has: Array<{ type: 'host'; value: string }>
  status?: number
  headers?: { Location: string }
  dest?: string
}

/**
 * Com um domínio por língua, cada um manda ao outro o que não é seu, ainda na borda. Em
 * findanglican.com ficam a busca em inglês, os arquivos e a API; o resto do Caminho
 * Anglicano, que um dia pode ganhar versão em inglês ali, vai com redirecionamento provisório.
 *
 * As páginas abertas com www vão para o endereço sem www, para os buscadores verem um site só.
 * Arquivos, API e `.well-known` continuam respondendo ali: o app do Ordo pede as capas dos
 * livros com www, e a Apple não segue redirecionamento no arquivo de Universal Links.
 */
export function domainRoutes(sites: Record<Lang, string>): EdgeRoute[] {
  if (sites.pt === sites.en) return []
  const host = (site: string) => new URL(site).host
  const route = (from: string, src: string, site: string, status = 308): EdgeRoute => ({
    src,
    has: [{ type: 'host', value: from }],
    status,
    headers: { Location: `${site}/$1` },
  })
  return [
    route(`www.${host(sites.en)}`, '^/(.*)$', sites.en),
    // A raiz vai sempre ao servidor (`server/middleware/entrada.ts`), mesmo que o portal um dia saia pronto do build.
    { src: '^/$', has: [{ type: 'host', value: host(sites.en) }], dest: '/__fallback' },
    route(host(sites.en), '^/((?!churches(?:/|$)|_|api/|\\.well-known/|entrada$)(?!.*\\.[a-z0-9]{2,11}$).+)$', sites.pt, 307),
    route(host(sites.pt), '^/(churches(?:/.*)?)$', sites.en),
    route(`www.${host(sites.pt)}`, '^/(churches(?:/.*)?)$', sites.en),
    route(`www.${host(sites.pt)}`, '^/((?!_|api/|\\.well-known/)(?!.*\\.[a-z0-9]{2,11}$).*)$', sites.pt),
  ]
}
