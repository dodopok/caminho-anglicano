import type { Church, CountryPayload, Names } from './types'

/**
 * As igrejas de cada jurisdição em todos os países, para a página dela mostrar todas de uma
 * vez. O índice é feito no build (`scripts/sincronizar.ts`): lê-lo é abrir um arquivo só, e
 * não os 150 países.
 */
export interface CountryPresence {
  code: string
  slug: string
  slugEn: string
  names: Names
  total: number
  /** Ausente quando são mais de `MAX_LISTED`: a página leva à do país. */
  churches?: Array<Pick<Church, 'slug' | 'name' | 'city' | 'region'>>
}
export type PresenceIndex = Record<string, CountryPresence[]>

/** Mais igrejas que isto num país e a página da jurisdição não lista uma por uma. */
export const MAX_LISTED = 300

/** Soma um país ao índice. "Independente" e "não confirmada" não são uma jurisdição, e ficam de fora. */
export function addPresence(index: PresenceIndex, { country, organizations, churches }: CountryPayload) {
  for (const { slug, independent, unconfirmed } of organizations) {
    if (independent || unconfirmed) continue
    const own = churches.filter((church) => church.organization === slug && !church.closed)
    if (!own.length) continue
    const listed = own
      .map(({ slug, name, city, region }) => ({ slug, name, city, region }))
      .sort((a, b) => (a.city ?? '').localeCompare(b.city ?? '') || a.name.localeCompare(b.name))
    ;(index[slug] ??= []).push({
      code: country.code,
      slug: country.slug,
      slugEn: country.slugEn,
      names: country.names,
      total: own.length,
      ...(own.length <= MAX_LISTED && { churches: listed }),
    })
  }
}

/** Só quem está em mais de um país precisa do índice. */
export const severalCountries = (index: PresenceIndex): PresenceIndex => Object.fromEntries(Object.entries(index).filter(([, countries]) => countries.length > 1))

export const presenceOf = (index: PresenceIndex | null, slug: string): CountryPresence[] => (index && Object.hasOwn(index, slug) ? index[slug]! : [])

/** Quantas igrejas em quantos países, com o da página; `null` se ela está só nele. */
export function worldTotal(presence: CountryPresence[], code: string, here: number): { churches: number; countries: number } | null {
  const others = presence.filter((country) => country.code !== code)
  if (!others.length) return null
  return { churches: others.reduce((sum, { total }) => sum + total, here), countries: others.length + (here ? 1 : 0) }
}
