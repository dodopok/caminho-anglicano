import { describe, expect, it } from 'vitest'
import { createDirectory } from '../lib/directory'
import { buildPage } from '../lib/page'
import type { DirectoryRoute } from '../lib/routes'
import { seoFor } from '../lib/seo'
import { renderSitemap, sitemapUrls } from '../lib/sitemap'
import { en } from '../lib/text/en'
import { pt } from '../lib/text/pt'
import type { CountryPayload, Lang } from '../lib/types'
import { brazil, countries, unitedStates } from './fixtures'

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
