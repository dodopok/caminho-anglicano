import { describe, expect, it } from 'vitest'
import { domainRoutes, entryCountry, entryLanguage, entryScript } from '../lib/entry'
import { countryOfTimezone } from '../lib/timezones'
import type { Lang } from '../lib/types'

const country = (code: string, slug: string, slugEn: string, es: string) => ({ code, slug, slugEn, names: { es } })
const countries = [
  country('BR', 'brasil', 'brazil', 'Brasil'),
  country('US', 'estados-unidos', 'united-states', 'Estados Unidos'),
  country('PT', 'portugal', 'portugal', 'Portugal'),
  country('ES', 'espanha', 'spain', 'España'),
  country('ENG', 'inglaterra', 'england', 'Inglaterra'),
  country('SCT', 'escocia', 'scotland', 'Escocia'),
  country('IE', 'irlanda', 'ireland', 'Irlanda'),
]

const sites = { pt: 'https://caminhoanglicano.com.br', en: 'https://findanglican.com', es: 'https://findanglican.com' }

describe('entrada do site', () => {
  it('a língua é a que o navegador põe primeiro, e a escolha da pessoa vale mais', () => {
    expect(entryLanguage(undefined, 'pt-BR,pt;q=0.9,en-US;q=0.8')).toBe('pt')
    expect(entryLanguage(undefined, 'en-US,en;q=0.9,pt;q=0.8')).toBe('en')
    expect(entryLanguage(undefined, 'es-MX,es;q=0.9,pt;q=0.5,en;q=0.4')).toBe('es')
    expect(entryLanguage(undefined, 'fr,es;q=0.9,en;q=0.8')).toBe('es')
    expect(entryLanguage(undefined, 'fr')).toBe('en')
    expect(entryLanguage(undefined)).toBe('en')
    expect(entryLanguage('pt', 'en')).toBe('pt')
    expect(entryLanguage('xx', 'en')).toBe('en')
  })

  it('o país é o da conexão, se o site o tiver, e a escolha da pessoa vale mais', () => {
    const code = (chosen: string | undefined, connection: { country?: string; region?: string }, lang: Lang = 'en') =>
      entryCountry(chosen, connection, countries, lang)?.code
    expect(code(undefined, { country: 'PT' })).toBe('PT')
    expect(code('BR', { country: 'PT' })).toBe('BR')
    expect(code('ZZ', { country: 'PT' })).toBe('PT')
    expect(code(undefined, { country: 'GB', region: 'LND' })).toBe('ENG')
    expect(code(undefined, { country: 'GB', region: 'SCT' })).toBe('SCT')
    expect(code(undefined, { country: 'GB', region: 'NIR' })).toBe('IE')
    expect(code(undefined, { country: 'GU' })).toBe('US')
    expect(code(undefined, { country: 'ZZ' })).toBe('US')
    expect(code(undefined, {}, 'pt')).toBe('BR')
    expect(code(undefined, {}, 'es')).toBe('ES')
  })

  it('conhece os fusos do Brasil, dos Estados Unidos e os nomes antigos', () => {
    expect(countryOfTimezone('America/Sao_Paulo')).toBe('BR')
    expect(countryOfTimezone('America/Chicago')).toBe('US')
    expect(countryOfTimezone('Australia/Sydney')).toBe('AU')
    expect(countryOfTimezone('Asia/Saigon')).toBe('VN')
    expect(countryOfTimezone('Etc/UTC')).toBeUndefined()
  })
})

describe('entrada pelo início em cache', () => {
  const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'
  /** Roda o passo do começo da página num aparelho de mentira e diz para onde ele levou. */
  function open({ zone = 'America/Sao_Paulo', kept = null as string | null, agent = PHONE, from = '', lang = 'pt' as Lang }) {
    let went = ''
    const location = { origin: 'https://caminhoanglicano.com.br', search: '?utm_source=x', hash: '', replace: (to: string) => (went = to) }
    const browser = {
      navigator: { userAgent: agent },
      document: { referrer: from },
      localStorage: { getItem: () => kept && JSON.stringify(kept) },
      Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) },
      location,
    }
    new Function(...Object.keys(browser), entryScript(countries, lang, sites))(...Object.values(browser))
    return went
  }

  it('leva ao país do aparelho e fica parado em casa', () => {
    expect(open({})).toBe('')
    expect(open({ zone: 'Europe/Lisbon' })).toBe('/igrejas/portugal?utm_source=x')
    expect(open({ lang: 'en' })).toBe('/churches/brazil?utm_source=x')
    expect(open({ lang: 'en', zone: 'America/Chicago' })).toBe('')
    expect(open({ lang: 'es', zone: 'America/Chicago' })).toBe('/iglesias/estados-unidos?utm_source=x')
    expect(open({ lang: 'es', zone: 'Europe/Madrid' })).toBe('')
    expect(open({ zone: 'Etc/UTC' })).toBe('')
  })

  it('a escolha guardada vale mais que o fuso', () => {
    expect(open({ kept: 'US' })).toBe('/igrejas/estados-unidos?utm_source=x')
    expect(open({ zone: 'Europe/Lisbon', kept: 'BR' })).toBe('')
  })

  it('não mexe com buscadores nem com quem já está no site', () => {
    const zone = 'America/Los_Angeles'
    expect(open({ zone })).not.toBe('')
    expect(open({ zone, agent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' })).toBe('')
    expect(open({ zone, agent: 'WhatsApp/2.24' })).toBe('')
    expect(open({ zone, from: 'https://findanglican.com/' })).toBe('')
    expect(open({ zone, from: 'https://caminhoanglicano.com.br/igrejas/iab' })).toBe('')
    expect(open({ zone, from: 'https://caminhoanglicano.com.br/' })).not.toBe('')
    expect(open({ zone, from: 'https://www.google.com/' })).not.toBe('')
  })
})

describe('um domínio por língua', () => {
  /** O que a borda da Vercel faz com um endereço. */
  function edge(host: string, path: string) {
    for (const route of domainRoutes(sites)) {
      if (route.has[0]!.value !== host) continue
      const found = new RegExp(route.src).exec(path)
      if (found) return route.dest ?? `${route.status} ${route.headers!.Location.replace('$1', found[1]!)}`
    }
    return 'aqui'
  }

  it('findanglican.com fica com a busca em inglês e em espanhol, os arquivos e a API', () => {
    for (const path of [
      '/churches',
      '/churches/canada/ontario',
      '/iglesias',
      '/iglesias/mexico/en/ciudad-de-mexico',
      '/api/diretorio/pais/US',
      '/_nuxt/a.js',
      '/_vercel/insights/script.js',
      '/robots.txt',
      '/diretorio/mapas/US.json',
      '/sitemap-diretorio/1.xml',
      '/favicon-48x48.png',
    ])
      expect(edge('findanglican.com', path), path).toBe('aqui')
    expect(edge('findanglican.com', '/')).toBe('/__fallback')
    expect(edge('findanglican.com', '/igrejas/iab')).toBe('307 https://caminhoanglicano.com.br/igrejas/iab')
    expect(edge('findanglican.com', '/ordo')).toBe('307 https://caminhoanglicano.com.br/ordo')
    expect(edge('findanglican.com', '/churchesx')).toBe('307 https://caminhoanglicano.com.br/churchesx')
    expect(edge('www.findanglican.com', '/churches/canada')).toBe('308 https://findanglican.com/churches/canada')
    expect(edge('www.findanglican.com', '/')).toBe('308 https://findanglican.com/')
  })

  it('o Caminho Anglicano fica como está e manda só o inglês e o espanhol', () => {
    for (const path of ['/', '/igrejas', '/igrejas/iab', '/ordo', '/glossario']) expect(edge('caminhoanglicano.com.br', path), path).toBe('aqui')
    expect(edge('caminhoanglicano.com.br', '/churches/canada')).toBe('308 https://findanglican.com/churches/canada')
    expect(edge('caminhoanglicano.com.br', '/iglesias/espana')).toBe('308 https://findanglican.com/iglesias/espana')
  })

  it('com www, as páginas vão para o endereço sem www, e arquivos e API respondem ali mesmo', () => {
    const www = 'www.caminhoanglicano.com.br'
    expect(edge(www, '/')).toBe('308 https://caminhoanglicano.com.br/')
    expect(edge(www, '/igrejas/localidade/pb')).toBe('308 https://caminhoanglicano.com.br/igrejas/localidade/pb')
    expect(edge(www, '/glossario')).toBe('308 https://caminhoanglicano.com.br/glossario')
    expect(edge(www, '/churches/canada')).toBe('308 https://findanglican.com/churches/canada')
    for (const path of ['/locs/thumbs/bas_1985_en.jpg', '/api/churches', '/_nuxt/a.js', '/_vercel/insights/script.js', '/.well-known/apple-app-site-association'])
      expect(edge(www, path), path).toBe('aqui')
  })

  it('numa prévia, com as três línguas no mesmo domínio, não há nada a mandar', () => {
    expect(domainRoutes({ pt: sites.pt, en: sites.pt, es: sites.pt })).toEqual([])
  })
})
