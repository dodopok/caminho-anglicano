import { aboutDiocese, aboutOrganization, aboutPlace, churchesKind, churchKind, itemsIn, organizationFull, placeIn, someTimed } from './about'
import { worldTotal } from './abroad'
import { churchItem, cityLabel, cityName, dioceseFullName, organizationName, organizationShort, regionName, type Directory, type Item } from './directory'
import { CONTACT } from './info/contact'
import { LANGUAGES, sayIn } from './languages'
import { LOGOS } from './logos'
import { byDay, dayTimes, worshipServices } from './schedule'
import { countryIn, localWords } from './search'
import { globalPaths, pathFor, type DirectoryRoute } from './routes'
import type { PageData } from './page'
import type { Church, Lang, Names } from './types'
import { textFor, type FaqItem, type Pair } from './text'
import { timezoneOf } from './timezones'
import { descriptionIn, serviceName, writtenLanguage } from './translate'

export interface Seo {
  title: string
  description: string
  noindex: boolean
  jsonLd: Array<Record<string, unknown>>
}

export const SITE_NAMES: Names = { pt: 'Caminho Anglicano', en: 'Find Anglican', es: 'Find Anglican' }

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

export type LinkKind = 'website' | 'instagram' | 'facebook' | 'youtube' | 'spotify' | 'bluesky' | 'whatsapp' | 'phone'

export interface ChurchLink {
  kind: LinkKind
  name: string
  url: string
}

/** Muita igreja põe a rede social no lugar do site: o endereço diz qual é. */
function kindOf(kind: LinkKind, url: string): LinkKind {
  if (kind !== 'website') return kind
  const host = url.replace(/^https?:\/\/(www\.|m\.|web\.)?/i, '').toLowerCase()
  if (/^instagram\.com/.test(host)) return 'instagram'
  if (/^(facebook|fb)\.(com|me)/.test(host)) return 'facebook'
  if (/^(youtube\.com|youtu\.be)/.test(host)) return 'youtube'
  if (/^bsky\.app/.test(host)) return 'bluesky'
  return /^(open\.)?spotify\.com/.test(host) ? 'spotify' : 'website'
}

const NETWORKS: Array<[LinkKind & keyof NonNullable<Church['links']>, string, string]> = [
  ['website', '', 'https://'],
  ['instagram', 'Instagram', 'https://www.instagram.com/'],
  ['facebook', 'Facebook', 'https://www.facebook.com/'],
  ['youtube', 'YouTube', 'https://www.youtube.com/'],
  ['spotify', 'Spotify', 'https://open.spotify.com/'],
  ['bluesky', 'Bluesky', 'https://bsky.app/profile/'],
]

/** Site e redes da igreja, prontos para abrir, sem repetir a mesma rede. */
export function churchLinks(item: Item, websiteWord: string): ChurchLink[] {
  const links = item.church?.links ?? {}
  const found = new Map<LinkKind, ChurchLink>()
  for (const [field, , base] of NETWORKS) {
    const url = externalLink(links[field], base)
    if (!url) continue
    const kind = kindOf(field, url)
    // O campo da própria rede vale mais que um endereço posto no lugar do site.
    if (kind === field || !found.has(kind)) found.set(kind, { kind, name: NETWORKS.find((entry) => entry[0] === kind)![1] || websiteWord, url })
  }
  return NETWORKS.flatMap(([kind]) => found.get(kind) ?? [])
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

/**
 * Caminho no Google Maps. Com rua e número vale o endereço escrito, com o nome da igreja, o
 * bairro e o CEP: um ponto no mapa pode cair no vizinho ou numa rua de mesmo nome. Sem
 * número, vale o ponto, a não ser que ele seja só aproximado.
 */
export function directionsTo(item: Item, countryName = ''): string {
  const { approximate, unplaced, address = '', postalCode } = item.church ?? {}
  // "7X5G+PW" é um código do próprio Google: junto do nome da igreja ele se perde.
  const plusCode = /^[2-9C-X]{4,8}\+[2-9C-X]{2,3}\b/i.test(address)
  const written = /\d/.test(address) || ((approximate || unplaced) && address)
  // O CEP escrito no endereço vale mais que o do campo, que às vezes é de outra rua.
  const code = /\b\d{5}-\d{3}\b/.test(address) ? '' : postalCode?.replace(/^0+-?0*$/, '')
  const parts = [plusCode ? '' : item.name, address, item.city, item.region, code, countryName]
  // O que o endereço já diz não se repete.
  const destination = parts.filter((part, index) => part && (index < 2 || !address.includes(part)) && parts.indexOf(part) === index).join(', ')
  return `https://www.google.com/maps/dir/?api=1&destination=${written ? encodeURIComponent(destination) : `${item.lat},${item.lng}`}`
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

/** O logo de uma jurisdição ou diocese, quando temos. */
const logoOf = (slug: string | undefined, origin: string) => (slug && LOGOS.has(slug) ? { logo: `${origin}/diretorio/logos/${slug}.webp` } : {})

const faqPage = (items: Pair[]) => ({
  '@type': 'FAQPage',
  mainEntity: items.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
})

export function itemJsonLd(item: Item, { directory, lang, origin }: SeoContext): Record<string, unknown> {
  const t = textFor(lang)
  const say = sayIn(lang)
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
      name: dioceseFullName(item.name, lang),
      url,
      ...logoOf(item.slug, origin),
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
    streetAddress: church.address ?? church.area,
    addressLocality: item.city,
    addressRegion: item.region,
    postalCode: church.postalCode,
    addressCountry: isoCountry(directory),
  }
  const events = worshipServices(item)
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
    ...(!item.anywhere && { geo: { '@type': 'GeoCoordinates', latitude: item.lat, longitude: item.lng } }),
    ...(sameAs.length && { sameAs }),
    ...(phone && { telephone: phone }),
    ...parent,
    ...(events.length &&
      !item.closed && {
        event: events.map((service) => ({
          '@type': 'Event',
          name: serviceName(service.label, lang) || say('Culto', 'Service', 'Culto'),
          // O horário é recorrente. Uma data avulsa ficaria vencida no cache.
          location: { '@type': 'Place', name: item.name, address },
          eventSchedule: {
            '@type': 'Schedule',
            repeatFrequency: service.weeks?.length ? 'P1M' : 'P1W',
            // O vocabulário não tem "o último domingo do mês".
            ...(service.weeks?.some((week) => week > 0) && { byMonthWeek: service.weeks.filter((week) => week > 0) }),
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
    if (route.city) crumbs.push({ name: cityName(page.city ?? '', lang, route.region), path: link(route) })
  }
  if (route.view === 'church' || route.view === 'diocese') {
    const item = focusItem(page, directory)
    if (route.view === 'diocese') {
      const organization = directory.organizations.get(item?.organization ?? directory.payload.dioceses[0]?.organization ?? '')
      if (organization) crumbs.push({ name: organizationShort(organization, lang), path: link({ view: 'organization', slug: organization.slug }) })
    }
    if (item) crumbs.push({ name: item.kind === 'diocese' ? dioceseFullName(item.name, lang) : item.name, path: link(route) })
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

/** "7.848 igrejas nos Estados Unidos, de 10 jurisdições.": o trecho das jurisdições vem à parte, para virar link. */
export function homeSummary(directory: Directory, lang: Lang): { text: string; organizations: string } {
  const { items, organizations, byOrganization } = directory.totals
  const independents = [...directory.organizations.values()].some((organization) => organization.independent && !organization.unconfirmed)
  const t = textFor(lang)
  // Só uma tem igrejas aqui, mesmo que o país mostre outras.
  const present = Object.keys(byOrganization).flatMap((slug) => directory.organizations.get(slug) ?? [])
  const only = organizations === 1 ? present.find((organization) => !organization.independent) : undefined
  if (directory.country.coverage === 3 && only) {
    const place = countryIn(directory, lang)
    const name = only.short?.[lang] ?? only.names[lang]
    const say = sayIn(lang)
    const others = present.length > 1 ? say(' e independentes', ' and independents', ' e independientes') : ''
    return { text: `${t.common.churches(items)} ${place}, ${say('da', 'of the', 'de la')} ${name}${others}.`, organizations: name }
  }
  const text = t.home.summary[3 - directory.country.coverage]!({ i: items, j: organizations, independents }, countryIn(directory, lang))
  return { text, organizations: t.common.organizations(organizations) }
}

export function seoFor(page: PageData, context: SeoContext): Seo {
  const { directory, lang, origin } = context
  const { route } = page
  const t = textFor(lang)
  const say = sayIn(lang)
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
      const world = lang === 'en' && directory.country.code === 'US'
      return seo(
        say(
          `Igrejas anglicanas ${place}: encontre a sua`,
          world ? 'Find an Anglican or Episcopal church near you' : `Anglican churches ${place}`,
          `Iglesias anglicanas ${place}: encuentra la tuya`,
        ),
        `${homeSummary(directory, lang).text} ${say(
          localWords('Busque por cidade, CEP ou nome, compare as jurisdições e responda ao quiz.', directory, lang),
          'Search by city, compare church bodies and take the quiz.',
          localWords('Busca por ciudad, código postal o nombre, compara las jurisdicciones y haz el test.', directory, lang),
        )}`,
        [
          {
            '@type': 'WebSite',
            '@id': `${origin}/#site`,
            name: site,
            url: origin + pathFor(route, directory.country, lang),
            inLanguage: t.lang,
            publisher: { '@id': `${origin}/#publisher` },
          },
          {
            '@type': 'Organization',
            '@id': `${origin}/#publisher`,
            name: site,
            url: origin + pathFor({ view: 'home' }, directory.country, lang),
            logo: `${origin}/android-chrome-512x512.png`,
            publishingPrinciples: origin + globalPaths('policy')[lang],
            correctionsPolicy: origin + globalPaths('corrections')[lang],
            contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: CONTACT.email, availableLanguage: LANGUAGES },
          },
          faqPage(homeFaq(directory, lang).flatMap((group) => group.items)),
        ],
      )
    }
    case 'search':
      return seo(
        `${t.search.submit}: ${directory.byDiocese ? t.common.diocesesTitle : t.search.churches} ${place}`,
        homeSummary(directory, lang).text,
        [],
        true,
      )
    case 'quiz':
      return seo(
        say(
          'Qual igreja anglicana combina com você? Responda ao quiz',
          'Which Anglican church fits you? A short quiz',
          '¿Qué iglesia anglicana va contigo? Haz el test',
        ),
        `${t.home.quizText} ${say(
          'Veja igrejas perto de você que combinam com o que você respondeu sobre culto, tradição, ordenação e casamento.',
          'See churches near you that match your answers on worship, tradition, ordination and marriage.',
          'Mira iglesias cerca de ti que coinciden con lo que respondes sobre culto, tradición, ordenación y matrimonio.',
        )}`,
        [
          { '@type': 'WebApplication', name: t.home.quizTitle, applicationCategory: 'LifestyleApplication', isAccessibleForFree: true, inLanguage: t.lang },
          crumbList,
        ],
      )
    case 'organizations':
      return seo(
        say(`Jurisdições anglicanas ${place}, comparadas`, `Anglican church bodies ${place}, compared`, `Jurisdicciones anglicanas ${place}, comparadas`),
        t.organizations.description,
        [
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
          faqPage(t.organizations.questions as Pair[]),
          crumbList,
        ],
      )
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
      const world = worldTotal(page.presence ?? [], directory.country.code, total)
      const about = organization ? aboutOrganization(organization, page, directory, lang) : null
      return seo(
        `${organizationFull(organization, lang)}: ${directory.byDiocese ? say('dioceses', 'dioceses', 'diócesis') : say('igrejas', 'churches', 'iglesias')} ${place}`,
        `${world ? `${t.organizations.worldwide(world.churches, world.countries)}. ` : ''}${organization?.descriptions?.[lang] ?? name} ${total && !world ? `${count}.` : ''}`,
        [
          {
            '@type': 'Organization',
            name,
            ...(organization?.acronym && { alternateName: organization.acronym }),
            url: origin + pathFor(route, directory.country, lang),
            ...(organization?.website && { sameAs: [organization.website] }),
            ...logoOf(organization?.slug, origin),
          },
          ...(items.length ? [list(name, items)] : []),
          ...(about?.questions.length ? [faqPage(about.questions)] : []),
          crumbList,
        ],
      )
    }
    case 'place': {
      const at = { region: route.region, city: page.city }
      const items = itemsIn(at, directory)
      const where = placeIn(at, directory, lang)
      const about = aboutPlace(at, directory, lang)
      const title = directory.byDiocese ? t.place.dioceseTitle(where) : `${churchesKind(items, directory, lang)} ${where}`
      const promise = someTimed(items)
        ? say('horários e endereços', 'service times', 'horarios y direcciones')
        : say('endereços e mapa', 'addresses and map', 'direcciones y mapa')
      return seo(directory.byDiocese ? title : `${title}: ${promise}`, about.description ?? about.lead, [
        list(title, items),
        ...(about.questions.length ? [faqPage(about.questions)] : []),
        crumbList,
      ])
    }
    case 'church': {
      const item = focusItem(page, directory)!
      const where = cityLabel(item, directory, '')
      const services = byDay(item).flatMap((entry) => (entry.weeks ? dayTimes(entry, t) : entry.times.map((time) => dayTimes({ ...entry, times: [time] }, t))))
      const clear = /anglican|episcopal/i.test(item.name)
      const kind = churchKind(item, directory, lang)
      return seo(
        `${item.name}${where ? (clear ? `, ${where}` : `: ${lang === 'en' ? kind : kind.toLowerCase()} ${say('em', 'in', 'en')} ${where}`) : ''}`,
        [
          `${kind}${where ? ` ${say('em', 'in', 'en')} ${where}` : ''} (${organizationShort(directory.organizations.get(item.organization), lang)})`,
          item.church?.address,
          services.length ? `${say('Cultos', 'Services', 'Cultos')}: ${services.slice(0, 4).join(', ')}` : '',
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
      const title = dioceseFullName(name, lang)
      const about = item ? aboutDiocese(item, directory, lang) : null
      const timed = someTimed(directory.items)
      const promise = directory.byDiocese
        ? ''
        : timed
          ? say(': igrejas e horários', ': churches and service times', ': iglesias y horarios')
          : say(': igrejas e endereços', ': churches and addresses', ': iglesias y direcciones')
      const abroad = diocese?.countries && diocese.countries[0] !== directory.country.code
      return seo(
        `${title} (${organizationShort(organization, lang)})${abroad ? ` ${place}` : ''}${promise}`,
        [
          about?.lead,
          diocese?.profile?.[lang],
          directory.byDiocese
            ? t.diocese.findParishHint
            : timed
              ? say(
                  'Veja cada igreja com endereço, mapa e horário de culto.',
                  'See each church with its address, map and service times.',
                  'Mira cada iglesia con su dirección, mapa y horario de culto.',
                )
              : say(
                  'Veja cada igreja com endereço, mapa e contato.',
                  'See each church with its address, map and contacts.',
                  'Mira cada iglesia con su dirección, mapa y contacto.',
                ),
        ]
          .filter(Boolean)
          .join(' '),
        [
          ...(item ? [itemJsonLd(item, context)] : []),
          ...(!directory.byDiocese && directory.items.length ? [list(title, directory.items)] : []),
          ...(about?.questions.length ? [faqPage(about.questions)] : []),
          crumbList,
        ],
      )
    }
    default:
      return seo(t.notFound.title, t.notFound.text, [], true)
  }
}
