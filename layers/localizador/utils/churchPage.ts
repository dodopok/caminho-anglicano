import type { Church, ChurchSchedule } from '../types/church'

/**
 * O que a página de uma igreja mostra ao Google e às pessoas: endereço único,
 * título, descrição e dados estruturados. Funções puras, sem depender do Nuxt.
 */

export const SITE_URL = 'https://caminhoanglicano.com.br'

type ChurchRef = Pick<Church, 'slug'> & { jurisdiction?: { slug: string } }

/** Endereço único da igreja, sempre em minúsculas. */
export function churchPath(church: ChurchRef): string {
  return `/igrejas/${jurisdictionPathSegment(church.jurisdiction?.slug)}/${church.slug}`
}

export function jurisdictionPathSegment(slug: string | undefined | null): string {
  return (slug || 'nao-especificado').toLowerCase()
}

/** "Domingo às 10h". Aguenta horários antigos, gravados só como texto ou sem hora. */
export function formatSchedule(schedule: ChurchSchedule | string | null | undefined): string {
  if (!schedule) return ''
  if (typeof schedule === 'string') return schedule.trim()

  const day = schedule.day?.toString().trim().replace(/:$/, '') || ''
  const time = schedule.time?.toString().trim() || ''
  if (day && time) return /^\d/.test(time) ? `${day} às ${time}` : `${day}: ${time.replace(/^-\s*/, '')}`
  return day || time || (schedule as { description?: string }).description?.trim() || ''
}

export function formatSchedules(schedules: Array<ChurchSchedule | string> | null | undefined): string[] {
  return (schedules || []).map(formatSchedule).filter(Boolean)
}

export function websiteUrl(website: string | undefined | null): string {
  const value = website?.trim()
  if (!value) return ''
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

export function instagramUsername(instagram: string | undefined | null): string {
  const value = instagram?.trim().replace(/^@/, '') || ''
  const afterDomain = value.split(/instagram\.com\//i)[1]
  return (afterDomain ?? value).split(/[/?#]/)[0].replace(/^@/, '')
}

export function instagramUrl(instagram: string | undefined | null): string {
  const username = instagramUsername(instagram)
  return username ? `https://www.instagram.com/${username}` : ''
}

/** Corta no fim de uma palavra, para a descrição não terminar pela metade no Google. */
export function truncateText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,.;:-]+$/, '')}…`
}

/** Muitos nomes não dizem que a igreja é anglicana ("Catedral da Reconciliação"): o título diz. */
export function churchTitle(church: Church): string {
  const place = `${church.city}, ${church.state}`
  const isClear = /anglican|episcopal/i.test(church.name)
  return `${church.name} - ${isClear ? place : `Igreja anglicana em ${place}`} | Caminho Anglicano`
}

/** Endereço e horários primeiro: é o que a pessoa procura quando busca a igreja. */
export function churchDescription(church: Church): string {
  const jurisdiction = church.jurisdiction?.name ? ` (${church.jurisdiction.name})` : ''
  const schedules = formatSchedules(church.schedules)
  const parts = [
    `Igreja anglicana em ${church.city}, ${church.state}${jurisdiction}`,
    church.address,
    schedules.length ? `Cultos: ${schedules.join(', ')}` : '',
    church.description || ''
  ]
  return truncateText(parts.map(part => part.trim().replace(/\.$/, '')).filter(Boolean).join('. ') + '.', 160)
}

export function churchStructuredData(church: Church) {
  const url = `${SITE_URL}${churchPath(church)}`
  const { website, instagram, youtube, spotify } = church.socialMedia || {}
  const sameAs = [websiteUrl(website), instagramUrl(instagram), youtube, spotify]
    .filter((link): link is string => !!link && /^https?:\/\//i.test(link))
  const hasPoint = Number.isFinite(church.latitude) && Number.isFinite(church.longitude)

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Church',
        '@id': `${url}#igreja`,
        name: church.name,
        url,
        ...(church.description && { description: church.description }),
        address: {
          '@type': 'PostalAddress',
          streetAddress: church.address,
          addressLocality: church.city,
          addressRegion: church.state,
          ...(church.postalCode && { postalCode: church.postalCode }),
          addressCountry: 'BR'
        },
        ...(hasPoint && {
          geo: { '@type': 'GeoCoordinates', latitude: church.latitude, longitude: church.longitude }
        }),
        ...(church.jurisdiction && {
          parentOrganization: {
            '@type': 'Organization',
            name: church.jurisdiction.fullName || church.jurisdiction.name,
            url: `${SITE_URL}/igrejas/${jurisdictionPathSegment(church.jurisdiction.slug)}`
          }
        }),
        ...(sameAs.length && { sameAs })
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { name: 'Igrejas', item: `${SITE_URL}/igrejas` },
          ...(church.jurisdiction
            ? [{ name: church.jurisdiction.name, item: `${SITE_URL}/igrejas/${jurisdictionPathSegment(church.jurisdiction.slug)}` }]
            : []),
          { name: church.name, item: url }
        ].map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, ...crumb }))
      }
    ]
  }
}

/** JSON para dentro de um <script>: um "</script>" num texto cadastrado não pode fechar a tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
