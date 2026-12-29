import { createDirectory, type Directory } from './directory'
import { INFO_UPDATED } from './info'
import { citySlug, DEFAULT_COUNTRY, globalPaths, INFO_VIEWS, pathFor, type DirectoryRoute } from './routes'
import { itemRoute } from './seo'
import type { CountryPayload, CountrySummary, Lang } from './types'

export interface SitemapUrl {
  /** O mesmo conteúdo em cada idioma. */
  paths: Record<Lang, string>
  lastmod?: string
}

/** Endereços de um país com igrejas ou dioceses: cada uma, mais as jurisdições e os lugares. */
function countryUrls(payload: CountryPayload): SitemapUrl[] {
  const { country, regions } = payload
  const directory = createDirectory(payload, 'pt')
  const routes: Array<[DirectoryRoute, string?]> = [
    [{ view: 'home' }],
    [{ view: 'organizations' }],
    [{ view: 'quiz' }],
    [{ view: 'add' }],
    ...payload.organizations.map((organization): [DirectoryRoute] => [{ view: 'organization', slug: organization.slug }]),
    ...directory.items.map((item): [DirectoryRoute, string?] => [itemRoute(item), item.church?.checkedAt]),
    ...(directory.byDiocese ? [] : dioceses(directory)),
  ]
  // A página do lugar mudou quando mudou a última das igrejas dela.
  const places = new Map<string, [DirectoryRoute, string?]>()
  const add = (key: string, route: DirectoryRoute, date = '') => places.set(key, [route, [places.get(key)?.[1] ?? '', date].sort().at(-1) || undefined])
  for (const item of directory.items) {
    for (const region of item.regions) add(region, { view: 'place', region }, item.church?.checkedAt)
    if (!directory.byDiocese && item.city)
      add(`${item.region ?? ''}/${citySlug(item.city)}`, { view: 'place', region: item.region, city: item.city }, item.church?.checkedAt)
  }
  routes.push(...places.values())
  return routes.map(([route, lastmod]) => ({ paths: { pt: pathFor(route, country, 'pt', regions), en: pathFor(route, country, 'en', regions) }, lastmod }))
}

/** Onde os itens são igrejas, cada diocese com igrejas também tem página. */
function dioceses({ items, dioceseItems }: Directory): Array<[DirectoryRoute]> {
  const used = new Set(items.map((item) => item.church?.diocese))
  return dioceseItems.filter((item) => used.has(item.slug)).map((item) => [itemRoute(item)])
}

/** Países em que só mostramos a província têm uma página cada, no início. */
export function sitemapUrls(countries: CountrySummary[], payloads: CountryPayload[]): SitemapUrl[] {
  const detailed = new Set(payloads.map((payload) => payload.country.code))
  const provinces = countries
    .filter((country) => !detailed.has(country.code))
    .map((country): SitemapUrl => ({ paths: { pt: pathFor({ view: 'home' }, country, 'pt'), en: pathFor({ view: 'home' }, country, 'en') } }))
  return [
    ...payloads.sort((a, b) => Number(b.country.code === DEFAULT_COUNTRY.pt) - Number(a.country.code === DEFAULT_COUNTRY.pt)).flatMap(countryUrls),
    ...provinces,
    ...INFO_VIEWS.map((view): SitemapUrl => ({ paths: globalPaths(view), lastmod: INFO_UPDATED })),
  ]
}

/** Páginas por arquivo. Com os dois idiomas, cada arquivo fica perto de 2 MB; a Vercel não entrega mais que 4,5. */
export const SITEMAP_SIZE = 2000

/** O arquivo de entrada: aponta para os outros, um a cada `SITEMAP_SIZE` páginas. */
export function renderSitemapIndex(total: number, site: string): string {
  const files = Array.from(
    { length: Math.ceil(total / SITEMAP_SIZE) },
    (_, index) => `<sitemap><loc>${site}/sitemap-diretorio/${index + 1}.xml</loc></sitemap>`,
  )
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...files, '</sitemapindex>'].join(
    '\n',
  )
}

/** Uma entrada por idioma, cada uma dizendo onde está a outra. */
export function renderSitemap(urls: SitemapUrl[], sites: Record<Lang, string>): string {
  const address = (path: string, lang: Lang) => `${sites[lang]}${encodeURI(path)}`.replace(/&/g, '&amp;')
  const entries = urls.flatMap(({ paths, lastmod }) => {
    const alternates = `<xhtml:link rel="alternate" hreflang="pt" href="${address(paths.pt, 'pt')}"/><xhtml:link rel="alternate" hreflang="en" href="${address(paths.en, 'en')}"/>`
    return (['pt', 'en'] as const).map(
      (lang) => `<url><loc>${address(paths[lang], lang)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}${alternates}</url>`,
    )
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
  ].join('\n')
}
