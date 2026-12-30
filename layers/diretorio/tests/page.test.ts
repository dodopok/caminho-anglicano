import { describe, expect, it } from 'vitest'
import { briefPayload } from '../lib/brief'
import countryFile from '../data/paises.json'
import { byCountryName, createDirectory, dioceseFullName } from '../lib/directory'
import { buildPage } from '../lib/page'
import type { DirectoryRoute } from '../lib/routes'
import { seoFor } from '../lib/seo'
import { renderSitemap, renderSitemapIndex, SITEMAP_SIZE, sitemapUrls } from '../lib/sitemap'
import { en } from '../lib/text/en'
import { pt } from '../lib/text/pt'
import type { CountryPayload, Lang } from '../lib/types'
import { brazil, church, countries, unitedStates } from './fixtures'

const sites = { pt: 'https://pt.test', en: 'https://en.test' }
const build = (route: DirectoryRoute, payload: CountryPayload, lang: Lang) => {
  const page = buildPage(route, { payload, countries, lang })
  return page && { page, seo: seoFor(page, { directory: createDirectory(page.payload, lang, page.totals), lang, origin: sites[lang] }) }
}

describe('páginas do diretório', () => {
  it('a página da igreja leva só os dados dela e os das vizinhas', () => {
    const { page, seo } = build({ view: 'church', organization: 'iab', slug: 'paroquia-do-espirito-santo-recife' }, brazil, 'pt')!
    expect(page.payload.churches[0]!.slug).toBe('paroquia-do-espirito-santo-recife')
    expect(seo.title).toContain('Recife')
    expect(JSON.stringify(seo.jsonLd)).toContain('"startTime":"10:00"')
    expect(seo.noindex).toBe(false)
  })

  it('os países vêm em ordem alfabética na língua da página', () => {
    const inOrder = (lang: Lang) => {
      const listed = countryFile.filter((country) => ['ZA', 'DE', 'BR', 'AT', 'US', 'ENG'].includes(country.code))
      return listed.sort(byCountryName(lang)).map((country) => country.names[lang])
    }
    expect(inOrder('pt')).toEqual(['África do Sul', 'Alemanha', 'Áustria', 'Brasil', 'Estados Unidos', 'Inglaterra'])
    expect(inOrder('en')).toEqual(['Austria', 'Brazil', 'England', 'Germany', 'South Africa', 'United States'])
  })

  it('o nome da diocese diz que é uma diocese, sem repetir', () => {
    expect(dioceseFullName('Diocese Anglicana do Recife', 'pt')).toBe('Diocese Anglicana do Recife')
    expect(dioceseFullName('Bath and Wells', 'pt')).toBe('Diocese de Bath e Wells')
    expect(dioceseFullName('Flórida', 'pt')).toBe('Diocese da Flórida')
    expect(dioceseFullName('Oeste do Texas', 'pt')).toBe('Diocese do Oeste do Texas')
    expect(dioceseFullName('Ilha de Hong Kong', 'pt')).toBe('Diocese da Ilha de Hong Kong')
    expect(dioceseFullName('Japão Oriental', 'pt')).toBe('Diocese do Japão Oriental')
    expect(dioceseFullName('Missionary Area of Macau', 'en')).toBe('Missionary Area of Macau')
    expect(dioceseFullName('Uruguai', 'pt')).toBe('Diocese do Uruguai')
    expect(dioceseFullName('República Dominicana', 'pt')).toBe('Diocese da República Dominicana')
    expect(dioceseFullName('Dominican Republic', 'en')).toBe('Diocese of the Dominican Republic')
    expect(dioceseFullName('Ilhas de Barlavento', 'pt')).toBe('Diocese das Ilhas de Barlavento')
    expect(dioceseFullName('Bahamas e Ilhas Turks e Caicos', 'pt')).toBe('Diocese das Bahamas e Ilhas Turks e Caicos')
    expect(dioceseFullName('Honduras', 'pt')).toBe('Diocese de Honduras')
    expect(dioceseFullName('Araucanía', 'pt')).toBe('Diocese da Araucanía')
    expect(dioceseFullName('Oxford', 'en')).toBe('Diocese of Oxford')
    expect(dioceseFullName('Rio Grande', 'en')).toBe('Diocese of the Rio Grande')
  })

  it('o título em inglês escreve "Anglican" com maiúscula', () => {
    const churches = [church({ id: 'u1', slug: 'st-john', name: 'St. John', city: 'Albany', region: 'NY', organization: 'tec', lat: 42, lng: -73 })]
    const { seo } = build(
      { view: 'church', organization: 'tec', slug: 'st-john' },
      { ...unitedStates, country: { ...unitedStates.country, coverage: 3 }, churches },
      'en',
    )!
    expect(seo.title).toContain('St. John: Anglican church in Albany')
  })

  it('corrige a jurisdição que veio errada no endereço', () => {
    expect(build({ view: 'church', organization: 'outra', slug: 'sao-paulo-apostolo' }, brazil, 'pt')!.page.route).toMatchObject({ organization: 'ieab' })
  })

  it('devolve nada para o que não existe', () => {
    expect(build({ view: 'church', organization: 'iab', slug: 'nada' }, brazil, 'pt')).toBeNull()
    expect(build({ view: 'organization', slug: 'nada' }, brazil, 'pt')).toBeNull()
    expect(build({ view: 'place', region: 'PE', city: 'caruaru' }, brazil, 'pt')).toBeNull()
  })

  it('só os resultados da busca ficam fora do Google', () => {
    expect(build({ view: 'search' }, brazil, 'pt')!.seo.noindex).toBe(true)
    for (const view of ['home', 'quiz', 'organizations', 'add'] as const) expect(build({ view }, unitedStates, 'en')!.seo.noindex, view).toBe(false)
  })
})

describe('país com milhares de igrejas', () => {
  const churches = Array.from({ length: 1600 }, (_, index) =>
    church({
      id: `u${index}`,
      number: 5000 + index,
      slug: `st-${index}`,
      name: `St. ${index}`,
      city: 'Albany',
      region: 'NY',
      organization: 'tec',
      diocese: 'tec-new-york',
      lat: 40 + index / 1000,
      lng: -74,
    }),
  )
  const crowded: CountryPayload = { ...unitedStates, country: { ...unitedStates.country, coverage: 3 }, churches }

  it('manda ao aparelho só o que a busca usa, e cabe na resposta da Vercel', () => {
    const brief = briefPayload(crowded)
    expect(brief.brief).toBe(true)
    expect(brief.churches).toHaveLength(1600)
    expect(brief.churches[0]).toMatchObject({ slug: 'st-0', city: 'Albany', diocese: 'tec-new-york' })
    expect(brief.churches[0]!.address).toBeUndefined()
    expect(briefPayload(brazil)).toBe(brazil)
  })

  it('o início leva os pontos somados, e a diocese lista as igrejas dela', () => {
    const home = build({ view: 'home' }, crowded, 'en')!.page
    expect(home.payload.churches.length).toBeLessThan(20)
    expect(home.points!.reduce((sum, [, , count]) => sum + count, 0)).toBe(1600)
    const diocese = build({ view: 'diocese', slug: 'tec-new-york' }, crowded, 'en')!.page
    expect(diocese.payload.churches.length).toBeGreaterThan(100)
    expect(JSON.stringify(diocese).length / 1600).toBeLessThan(350)
  })

  it('divide o mapa do site em arquivos', () => {
    expect(renderSitemapIndex(SITEMAP_SIZE * 2 + 1, 'https://pt.test').match(/<sitemap>/g)).toHaveLength(3)
    expect(sitemapUrls(countries, [crowded]).map((url) => url.paths.en)).toEqual(
      expect.arrayContaining(['/churches/us/tec/st-7', '/churches/us/dioceses/tec-new-york', '/churches/us/in/new-york/albany']),
    )
  })
})

describe('mapa do site', () => {
  const urls = sitemapUrls(countries, [unitedStates, brazil])
  const paths = urls.flatMap((url) => [url.paths.pt, url.paths.en])

  it('traz cada igreja, diocese, lugar e país, uma vez só, nos dois idiomas', () => {
    for (const path of [
      '/igrejas/iab/paroquia-do-espirito-santo-recife',
      '/churches/brazil/iab/paroquia-do-espirito-santo-recife',
      '/churches/us/dioceses/tec-new-york',
      '/igrejas/localidade/pe/recife',
      '/igrejas/franca',
    ]) {
      expect(paths).toContain(path)
    }
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('diz em cada entrada onde está o outro idioma', () => {
    const xml = renderSitemap(urls.slice(0, 1), sites)
    expect(xml).toContain('<loc>https://pt.test/igrejas</loc>')
    expect(xml).toContain('hreflang="en" href="https://en.test/churches/brazil"')
  })
})

describe('textos', () => {
  const shape = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.length
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape(entry)]))
        : typeof value

  it('português e inglês têm os mesmos textos', () => {
    expect(shape(en)).toEqual(shape(pt))
  })

  it('em português se ora, não se reza', () => {
    expect(JSON.stringify(pt, (_, value) => (typeof value === 'function' ? String(value) : value))).not.toMatch(/\brez(a|e|ar|em|am|ando)\b/i)
  })
})
