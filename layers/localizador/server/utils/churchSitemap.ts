import { SITE_URL, churchPath, jurisdictionPathSegment } from '../../utils/churchPage'
import { slugify } from '../../utils/slug'
import { isValidStateCode, normalizeStateCode } from '../../utils/states'

export interface SitemapChurchRow {
  slug: string | null
  city: string | null
  state: string | null
  updated_at: string
  jurisdiction: { slug: string } | null
}

/**
 * Endereços do sitemap a partir das igrejas: a página de cada uma, mais as de
 * jurisdição, estado e cidade que têm ao menos uma igreja. `lastmod` é a data da
 * mudança mais recente nos dados que a página mostra, nunca a data do deploy.
 */
export function churchSitemapUrls(rows: SitemapChurchRow[]) {
  const lastmodByPath = new Map<string, string>()

  const add = (path: string, updatedAt: string) => {
    const current = lastmodByPath.get(path)
    if (!current || Date.parse(updatedAt) > Date.parse(current)) lastmodByPath.set(path, updatedAt)
  }

  for (const row of rows) {
    if (row.slug) {
      add(churchPath({ slug: row.slug, jurisdiction: row.jurisdiction || undefined }), row.updated_at)
    }
    if (row.jurisdiction) {
      add(`/igrejas/${jurisdictionPathSegment(row.jurisdiction.slug)}`, row.updated_at)
    }

    // As páginas de localidade respondem 404 para siglas fora das 27 UFs
    const state = normalizeStateCode(row.state)
    if (!isValidStateCode(state)) continue
    const statePath = `/igrejas/localidade/${state.toLowerCase()}`
    add(statePath, row.updated_at)
    const city = slugify(row.city || '')
    if (city) add(`${statePath}/${city}`, row.updated_at)
  }

  return [...lastmodByPath].map(([loc, lastmod]) => ({ loc, lastmod }))
}

export function renderSitemap(urls: Array<{ loc: string, lastmod: string }>): string {
  const entries = urls.map(({ loc, lastmod }) => {
    const url = `${SITE_URL}${encodeURI(loc)}`.replace(/&/g, '&amp;')
    return `  <url><loc>${url}</loc><lastmod>${new Date(lastmod).toISOString()}</lastmod></url>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>'
  ].join('\n')
}
