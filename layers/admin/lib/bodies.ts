import { normalize } from '../../diretorio/lib/normalize'
import type { PanelCountry } from './types'

/** A jurisdição que a pessoa escreveu com as palavras dela. */
export interface WrittenBody {
  /** Endereço da jurisdição, quando o texto só pode ser uma. */
  slug?: string
  /** O texto fala de uma tradição que várias jurisdições têm, não de uma delas. */
  family?: boolean
}

const plain = (text: string) => normalize(text).replace(/[^a-z0-9]+/g, ' ').trim()
const ALONE = /\b(independent|independente|unaffiliated|non denominational|nondenominational|sem jurisdicao|sem vinculo)\b/
const CONTINUING = /\b(continuing|continuum|continuante)\b/
const FAMILY = /\b(continuing|continuum|continuante|traditional|tradicional|anglo ?cath?olic|anglo ?catolic[ao])\b/
/** "Não é mais da ACNA" cita uma jurisdição sem dizer que é ela. */
const DENIES = /\b(not|isn t|no longer|nao|former|formerly|left|ex|antes|deixou|saiu)\b/

export function bodyFrom(text: string, country: PanelCountry | null): WrittenBody {
  const words = plain(text)
  if (!words || !country) return {}
  if (DENIES.test(words)) return {}
  const real = country.organizations.filter((entry) => !entry.network && !entry.unconfirmed && !entry.independent)
  const says = (name: string) => name.length > 2 && ` ${words} `.includes(` ${name} `)
  const found = real.flatMap((entry) => {
    const names = [entry.acronym, ...Object.values(entry.names), ...Object.values(entry.short ?? {})].map((name) => plain(name ?? '').replace(/^the /, '')).filter(says)
    return names.length ? [{ slug: entry.slug, name: names.sort((a, b) => b.length - a.length)[0]! }] : []
  })
  // "Anglican Church" dentro de "Anglican Church in North America" não é outra jurisdição.
  const whole = found.filter((entry) => !found.some((other) => other.slug !== entry.slug && other.name.length > entry.name.length && other.name.includes(entry.name)))
  if (whole.length === 1) return { slug: whole[0]!.slug }
  if (whole.length) return {}
  if (ALONE.test(words)) {
    const alone = country.organizations.filter((entry) => entry.independent && !entry.unconfirmed)
    const fits = alone.find((entry) => (entry.family === 'continuing') === CONTINUING.test(words)) ?? alone[0]
    if (fits) return { slug: fits.slug }
  }
  return FAMILY.test(words) ? { family: true } : {}
}
