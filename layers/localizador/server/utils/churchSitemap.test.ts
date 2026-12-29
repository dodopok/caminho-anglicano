import { describe, it, expect } from 'vitest'
import { churchSitemapUrls, renderSitemap } from './churchSitemap'

const row = (over: Partial<Parameters<typeof churchSitemapUrls>[0][number]> = {}) => ({
  slug: 'a',
  city: 'São Paulo',
  state: 'SP',
  updated_at: '2026-01-01T00:00:00Z',
  jurisdiction: { slug: 'IEAB' },
  ...over
})

describe('sitemap das igrejas', () => {
  it('lista a igreja, a jurisdição, o estado e a cidade', () => {
    expect(churchSitemapUrls([row()]).map(url => url.loc)).toEqual([
      '/igrejas/ieab/a',
      '/igrejas/ieab',
      '/igrejas/localidade/sp',
      '/igrejas/localidade/sp/sao-paulo'
    ])
  })

  it('não repete endereços e guarda a data mais recente', () => {
    const urls = churchSitemapUrls([row(), row({ slug: 'b', updated_at: '2026-06-01T00:00:00Z' })])
    expect(new Set(urls.map(url => url.loc)).size).toBe(urls.length)
    expect(urls.find(url => url.loc === '/igrejas/ieab')?.lastmod).toBe('2026-06-01T00:00:00Z')
    expect(urls.find(url => url.loc === '/igrejas/ieab/a')?.lastmod).toBe('2026-01-01T00:00:00Z')
  })

  it('deixa de fora estados que respondem 404', () => {
    const urls = churchSitemapUrls([row({ state: 'Centro-Oeste' })])
    expect(urls.some(url => url.loc.includes('localidade'))).toBe(false)
  })

  it('gera XML com o endereço completo', () => {
    expect(renderSitemap(churchSitemapUrls([row()]))).toContain(
      '<url><loc>https://caminhoanglicano.com.br/igrejas/ieab/a</loc><lastmod>2026-01-01T00:00:00.000Z</lastmod></url>'
    )
  })
})
