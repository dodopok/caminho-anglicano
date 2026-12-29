import { churchItem, cityLabel, organizationName, organizationShort, regionName, type Directory, type Item } from './directory'
import { hourOf, nextDate, nextService, nowIn, serviceWhen, worshipServices } from './schedule'
import { countryIn } from './search'
import { pathFor, type DirectoryRoute } from './routes'
import type { PageData } from './page'
import type { Lang, Names } from './types'
import { textFor, type FaqItem, type Pair } from './text'
import { timezoneOf } from './timezones'
import { descriptionIn, serviceName, writtenLanguage } from './translate'

export interface Seo {
  title: string
  description: string
  noindex: boolean
  jsonLd: Array<Record<string, unknown>>
}

export const SITE_NAMES: Names = { pt: 'Caminho Anglicano', en: 'Find Anglican' }

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Corta no fim de uma palavra. */
export function shorten(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,.;:-]+$/, '')}…`
}

const externalLink = (value: string | undefined, base: string) =>
  !value ? null : /^https?:\/\//i.test(value) ? value : `${base}${value.replace(/^@/, '').replace(/[^\w.@/-]/g, '')}`

/** Links da igreja, prontos para abrir. */
export function churchLinks(item: Item, websiteWord: string): Array<{ name: string; url: string }> {
  const links = item.church?.links ?? {}
  return [
    { name: websiteWord, url: externalLink(links.website, 'https://') },
    { name: 'Instagram', url: externalLink(links.instagram, 'https://www.instagram.com/') },
    { name: 'Facebook', url: externalLink(links.facebook, 'https://www.facebook.com/') },
    { name: 'YouTube', url: externalLink(links.youtube, 'https://www.youtube.com/') },
    { name: 'Spotify', url: externalLink(links.spotify, 'https://open.spotify.com/') },
  ].filter((link): link is { name: string; url: string } => Boolean(link.url))
}

/** Número para `tel:` e WhatsApp: só dígitos, com o código do país que a igreja publicou. */
const digits = (value: string | undefined) => value?.replace(/\D/g, '') || ''

/** Telefone e WhatsApp, prontos para tocar. */
export function churchPhones(item: Item): Array<{ kind: 'phone' | 'whatsapp'; label: string; url: string }> {
  const { phone, whatsapp } = item.church?.links ?? {}
  return [
    { kind: 'phone' as const, label: phone ?? '', url: digits(phone) && `tel:+${digits(phone)}` },
    { kind: 'whatsapp' as const, label: whatsapp ?? '', url: digits(whatsapp) && `https://wa.me/${digits(whatsapp)}` },
  ].filter((entry) => entry.url)
}

/** Caminho no Google Maps. Com o ponto aproximado, vale o endereço escrito, se tiver número. */
export function directionsTo(item: Item): string {
  const { approximate, address } = item.church ?? {}
  const written = approximate && address && /\d/.test(address) ? [address, item.city, item.region].filter(Boolean).join(', ') : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${written ? encodeURIComponent(written) : `${item.lat},${item.lng}`}`
}

export const itemRoute = (item: Item): DirectoryRoute =>
  item.kind === 'diocese' ? { view: 'diocese', slug: item.slug } : { view: 'church', organization: item.organization, slug: item.slug }

interface SeoContext {
  directory: Directory
  lang: Lang
  /** Endereço do site neste idioma, sem barra no fim. */
  origin: string
}

/** O Reino Unido é um país só para o Google, e quatro na nossa lista. */
const isoCountry = (directory: Directory) => (['ENG', 'SCT', 'WLS'].includes(directory.country.code) ? 'GB' : directory.country.code)

/** A apresentação que a igreja escreveu, na língua da página quando temos a tradução. */
const describe = (text: string, directory: Directory, lang: Lang) => descriptionIn(text, lang, writtenLanguage(directory.country.code)).text

export function itemJsonLd(item: Item, { directory, lang, origin }: SeoContext): Record<string, unknown> {
  const t = textFor(lang)
  const url = origin + pathFor(itemRoute(item), directory.country, lang, directory.regions)
  const organization = directory.organizations.get(item.organization)
  const parent = organization && {
    parentOrganization: {
      '@type': 'Organization',
      name: organizationName(organization, lang),
      url: origin + pathFor({ view: 'organization', slug: organization.slug }, directory.country, lang),
    },
  }
  if (item.kind === 'diocese') {
    return {
      '@type': 'Organization',
      '@id': `${url}#diocese`,
      name: lang === 'en' ? `Diocese of ${item.name}` : `Diocese de ${item.name}`,
      url,
      ...(item.regions.length && { areaServed: item.regions.map((code) => ({ '@type': 'AdministrativeArea', name: regionName(directory, code, lang) })) }),
      ...(item.city && {
        address: { '@type': 'PostalAddress', addressLocality: item.city, addressRegion: item.region, addressCountry: isoCountry(directory) },
      }),
      ...(item.diocese?.website && { sameAs: [item.diocese.website] }),
      ...parent,
    }
  }
  const church = item.church!
  const address = {
    '@type': 'PostalAddress',
    streetAddress: church.address,
    addressLocality: item.city,
    addressRegion: item.region,
    postalCode: church.postalCode,
    addressCountry: isoCountry(directory),
  }
  const events = worshipServices(item).filter((service) => !service.weeks?.length)
  const sameAs = churchLinks(item, t.common.website).map((link) => link.url)
  const { phone } = church.links ?? {}
  const timezone = timezoneOf(item, directory.country)
  return {
    '@type': 'Church',
    '@id': `${url}#igreja`,
    name: item.name,
    url,
    ...(church.description && { description: describe(church.description, directory, lang) }),
    address,
    geo: { '@type': 'GeoCoordinates', latitude: item.lat, longitude: item.lng },
    ...(sameAs.length && { sameAs }),
    ...(phone && { telephone: phone }),
    ...parent,
    ...(events.length &&
      !item.closed && {
        event: events.map((service) => ({
          '@type': 'Event',
          name: serviceName(service.label, lang) || (lang === 'en' ? 'Service' : 'Culto'),
          startDate: nextDate(service, timezone),
          location: { '@type': 'Place', name: item.name, address },
          eventSchedule: {
            '@type': 'Schedule',
            repeatFrequency: 'P1W',
            byDay: `https://schema.org/${DAY_NAMES[service.day]}`,
            startTime: service.time,
            scheduleTimezone: timezone,
          },
        })),
      }),
  }
}

export interface Crumb {
  name: string
  path: string
}

/** Caminho de volta: país, jurisdição ou estado, e a página. */
export function breadcrumbs(page: PageData, directory: Directory, lang: Lang): Crumb[] {
  const { route } = page
  const country = directory.country
  const link = (to: DirectoryRoute) => pathFor(to, country, lang, directory.regions)
  const t = textFor(lang)
  const crumbs: Crumb[] = [{ name: country.names[lang], path: link({ view: 'home' }) }]
  if (route.view === 'church' || route.view === 'organization') {
    const slug = route.view === 'church' ? route.organization : route.slug
    crumbs.push({ name: organizationShort(directory.organizations.get(slug), lang), path: link({ view: 'organization', slug }) })
  }
  if (route.view === 'place') {
    if (route.region) crumbs.push({ name: regionName(directory, route.region, lang), path: link({ view: 'place', region: route.region }) })
    if (route.city) crumbs.push({ name: page.city ?? '', path: link(route) })
  }
  if (route.view === 'church' || route.view === 'diocese') {
    const item = focusItem(page, directory)
    if (route.view === 'diocese') {
      const organization = directory.organizations.get(item?.organization ?? directory.payload.dioceses[0]?.organization ?? '')
      if (organization) crumbs.push({ name: organizationShort(organization, lang), path: link({ view: 'organization', slug: organization.slug }) })
    }
    if (item) crumbs.push({ name: item.name, path: link(route) })
  }
  if (route.view === 'organizations') crumbs.push({ name: t.nav.organizations, path: link(route) })
  return crumbs
}

/** A igreja ou diocese de que a página trata. */
export function focusItem(page: PageData, directory: Directory): Item | undefined {
  const { route } = page
  if (route.view === 'church') {
    // A da página vem completa; a do país inteiro pode vir resumida (`lib/brief.ts`).
    const own = page.payload.churches.find((church) => church.slug === route.slug)
    return own && churchItem(own)
  }
  if (route.view === 'diocese') return directory.dioceseItems.find((item) => item.diocese?.slug === route.slug)
  return undefined
}

export interface FaqGroup {
  id: 'visit' | 'faith' | 'churches' | 'site'
  title: string
  items: Pair[]
}

/** "Homens e mulheres podem ser… (IEAB, REB)", na ordem dos textos do site. */
function positionsFaq(directory: Directory, lang: Lang): Pair[] {
  const t = textFor(lang)
  const sentences = { ordination: t.ordinationSentences, marriage: t.marriageSentences } as Record<'ordination' | 'marriage', Record<string, string>>
  return (['ordination', 'marriage'] as const).flatMap((topic): Pair[] => {
    const names = new Map<string, string[]>()
    for (const organization of directory.organizations.values()) {
      const value = organization.answers?.[topic]?.value
      if (!value || organization.independent || organization.network) continue
      names.set(value, [...(names.get(value) ?? []), organizationShort(organization, lang)])
    }
    if ([...names.values()].flat().length < 2) return []
    const lines = Object.keys(sentences[topic]).flatMap((value) =>
      names.has(value) ? `${names.get(value)!.join(', ')}: ${lowerFirst(sentences[topic][value]!)}` : [],
    )
    const [question, opening] = t.home.faqPositions[topic]
    return [[question, [opening, ...lines, t.home.faqPositions.more].join('\n')]]
  })
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Perguntas do início, em grupos, com os números e as igrejas do país. */
export function homeFaq(directory: Directory, lang: Lang): FaqGroup[] {
  const t = textFor(lang)
  const { items, organizations } = directory.totals
  const { code, coverage } = directory.country
  const counts = { i: items, j: organizations, list: coverage > 1 ? (directory.byDiocese ? t.common.dioceses(items) : t.common.churches(items)) : undefined }
  const fill = (list: FaqItem[]): Pair[] => list.map(([question, answer]) => [question, typeof answer === 'function' ? answer(counts) : answer])
  const groups: Array<[FaqGroup['id'], Pair[]]> = [
    ['visit', fill(t.home.faqVisit)],
    ['faith', fill(t.home.faqFaith)],
    ['churches', [...fill(t.home.faqChurches[code] ?? t.home.faqChurches['*']!), ...positionsFaq(directory, lang)]],
    ['site', fill(coverage > 1 ? t.home.faqSite : t.home.faqSite.slice(1))],
  ]
  return groups.map(([id, list]) => ({ id, title: t.home.faqGroups[id], items: list }))
}

export function homeSummary(directory: Directory, lang: Lang): string {
  const { items, organizations } = directory.totals
  const independents = [...directory.organizations.values()].some((organization) => organization.independent && !organization.unconfirmed)
  const t = textFor(lang)
  const only = organizations === 1 ? [...directory.organizations.values()][0] : undefined
  if (directory.country.coverage === 3 && only) {
    const place = countryIn(directory, lang)
    return lang === 'en'
      ? `${items} churches ${place}, of the ${only.short?.en ?? only.names.en}.`
      : `${items} igrejas ${place}, da ${only.short?.pt ?? only.names.pt}.`
  }
  return t.home.summary[3 - directory.country.coverage]!({ i: items, j: organizations, independents }, countryIn(directory, lang))
}

export function seoFor(page: PageData, context: SeoContext): Seo {
  const { directory, lang, origin } = context
  const { route } = page
  const t = textFor(lang)
  const en = lang === 'en'
  const site = SITE_NAMES[lang]
  const place = countryIn(directory, lang)
  const list = (name: string, items: Item[]) => ({
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 50).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: origin + pathFor(itemRoute(item), directory.country, lang, directory.regions),
      name: item.name,
    })),
  })
  const crumbs = breadcrumbs(page, directory, lang)
  const crumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: origin + crumb.path })),
  }
  const seo = (title: string, description: string, jsonLd: Seo['jsonLd'] = [], noindex = false): Seo => ({
    title: title.includes(site) || title.length > 48 ? title : `${title} | ${site}`,
    description: shorten(description),
    jsonLd,
    noindex,
  })

  switch (route.view) {
    case 'home': {
      const world = en && directory.country.code === 'US'
      return seo(
        en ? (world ? 'Find an Anglican or Episcopal church near you' : `Anglican churches ${place}`) : `Igrejas anglicanas ${place}: encontre a sua`,
        `${homeSummary(directory, lang)} ${en ? 'Search by city, compare church bodies and take the quiz.' : 'Busque por cidade ou CEP, compare as jurisdições e responda ao quiz.'}`,
        [
          { '@type': 'WebSite', '@id': `${origin}/#site`, name: site, url: origin + pathFor(route, directory.country, lang), inLanguage: t.lang },
          {
            '@type': 'FAQPage',
            mainEntity: homeFaq(directory, lang)
              .flatMap((group) => group.items)
              .map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
          },
        ],
      )
    }
    case 'search':
      return seo(`${t.search.submit}: ${directory.byDiocese ? t.common.diocesesTitle : t.search.churches} ${place}`, homeSummary(directory, lang), [], true)
    case 'quiz':
      return seo(
        en ? 'Which Anglican church fits you? A short quiz' : 'Qual igreja anglicana combina com você? Responda ao quiz',
        `${t.home.quizText} ${en ? 'See churches near you that match your answers on worship, tradition, ordination and marriage.' : 'Veja igrejas perto de você que combinam com o que você respondeu sobre culto, tradição, ordenação e casamento.'}`,
        [
          { '@type': 'WebApplication', name: t.home.quizTitle, applicationCategory: 'LifestyleApplication', isAccessibleForFree: true, inLanguage: t.lang },
          crumbList,
        ],
      )
    case 'organizations':
      return seo(en ? `Anglican church bodies ${place}, compared` : `Jurisdições anglicanas ${place}, comparadas`, t.organizations.description, [
        {
          '@type': 'ItemList',
          name: t.organizations.title(place),
          itemListElement: [...directory.organizations.values()].map((organization, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: origin + pathFor({ view: 'organization', slug: organization.slug }, directory.country, lang),
            name: organizationName(organization, lang),
          })),
        },
        {
          '@type': 'FAQPage',
          mainEntity: t.organizations.questions.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
        },
        crumbList,
      ])
    case 'add':
      return seo(t.add.title, `${t.home.addText} ${t.add.text}`)
    case 'brand':
      return seo(t.brand.title, t.brand.text)
    case 'data':
    case 'policy':
    case 'corrections':
    case 'terms':
      return seo(t.info.pages[route.view].title, t.info.pages[route.view].text)
    case 'organization': {
      const organization = directory.organizations.get(route.slug)
      const name = organizationName(organization, lang)
      const items = directory.items
      const total = directory.totals.byOrganization[route.slug] ?? items.length
      const count = directory.byDiocese ? t.common.dioceses(total) : t.common.churches(total)
      return seo(
        en ? `${name}: ${directory.byDiocese ? 'dioceses' : 'churches'} ${place}` : `${name}: ${directory.byDiocese ? 'dioceses' : 'igrejas'} ${place}`,
        `${organization?.descriptions?.[lang] ?? name} ${total ? `${count}.` : ''}`,
        [
          {
            '@type': 'Organization',
            name,
            ...(organization?.acronym && { alternateName: organization.acronym }),
            url: origin + pathFor(route, directory.country, lang),
            ...(organization?.website && { sameAs: [organization.website] }),
          },
          ...(items.length ? [list(name, items)] : []),
          crumbList,
        ],
      )
    }
    case 'place': {
      const region = route.region ? regionName(directory, route.region, lang) : ''
      const label = page.city ? [page.city, route.region].filter(Boolean).join(', ') : region
      const items = directory.items.filter((item) => (page.city ? item.city === page.city && (!route.region || item.region === route.region) : true))
      const timed = items.find((item) => worshipServices(item).some((service) => !service.weeks?.length))
      const next = timed && nextService(timed, nowIn(timezoneOf(timed, directory.country)))
      const title = directory.byDiocese
        ? t.place.dioceseTitle(label)
        : en
          ? `Anglican churches in ${label}: times and addresses`
          : `Igrejas anglicanas em ${label}: horários e endereços`
      return seo(
        title,
        `${directory.byDiocese ? t.place.dioceseSummary(items.length, label) : t.place.summary(items.length, label)}${next ? ` ${timed.name}: ${serviceWhen(next, t)}.` : ''}`,
        [list(title, items), crumbList],
      )
    }
    case 'church': {
      const item = focusItem(page, directory)!
      const where = cityLabel(item, directory, '')
      const services = worshipServices(item)
        .filter((service) => !service.weeks?.length)
        .sort((a, b) => a.day - b.day || hourOf(a.time) - hourOf(b.time))
        .map((service) => `${t.days.long[service.day]} ${t.common.clock(service.time)}`)
      const clear = /anglican|episcopal/i.test(item.name)
      const kind = en ? 'Anglican church' : 'Igreja anglicana'
      return seo(
        `${item.name}${where ? (clear ? `, ${where}` : `: ${en ? kind : kind.toLowerCase()} ${en ? 'in' : 'em'} ${where}`) : ''}`,
        [
          `${kind}${where ? ` ${en ? 'in' : 'em'} ${where}` : ''} (${organizationShort(directory.organizations.get(item.organization), lang)})`,
          item.church?.address,
          services.length ? `${en ? 'Services' : 'Cultos'}: ${services.slice(0, 4).join(', ')}` : '',
          // O ponto final já é posto abaixo.
          item.church?.description && describe(item.church.description, directory, lang).replace(/\.$/, ''),
        ]
          .filter(Boolean)
          .join('. ') + '.',
        [itemJsonLd(item, context), crumbList],
      )
    }
    case 'diocese': {
      const item = focusItem(page, directory)
      const diocese = directory.payload.dioceses.find((entry) => entry.slug === route.slug)
      const name = diocese?.names[lang] ?? ''
      const organization = directory.organizations.get(diocese?.organization ?? '')
      const title = /dioces/i.test(name) ? name : en ? `Diocese of ${name}` : `Diocese de ${name}`
      return seo(
        `${title}, ${organizationShort(organization, lang)}`,
        [
          diocese?.profile?.[lang],
          diocese?.city && `${t.diocese.see}: ${diocese.city}.`,
          directory.byDiocese ? '' : `${t.common.churches(directory.items.length)}.`,
          organizationName(organization, lang) + '.',
          t.diocese.findParishHint,
        ]
          .filter(Boolean)
          .join(' '),
        [...(item ? [itemJsonLd(item, context)] : []), ...(!directory.byDiocese && directory.items.length ? [list(title, directory.items)] : []), crumbList],
      )
    }
    default:
      return seo(t.notFound.title, t.notFound.text, [], true)
  }
}
