import type { Point } from './geo'
import type { Lang } from './types'

/**
 * Código postal → ponto no mapa. Cada país tem o seu formato, e aqui fica tudo o que muda de um para
 * o outro: como se chama, como se escreve e até onde vale a precisão. As tabelas ficam em
 * `public/diretorio/codigos-postais/<tabela>/<primeiro caractere>.json`, feitas por
 * `scripts/codigos-postais.ts`; o aparelho baixa só a parte do código que a pessoa digitou.
 */

/** [código, latitude, longitude]. O código é o do nível mais fino que a tabela guarda (`keys[0]`). */
export type PostalRow = [string, number, number]

interface PostalFormat {
  /** Pasta da tabela. Os lugares que dividem a mesma numeração dividem a tabela. */
  table: (typed: string) => string
  pattern: RegExp
  /**
   * Do trecho mais preciso ao mais largo que ainda diz onde a pessoa está. Se a tabela não tem o
   * primeiro, vale o meio dos códigos que começam com o seguinte.
   */
  keys: (typed: string) => string[]
}

interface PostalSystem extends PostalFormat {
  /** O que vai antes do código no título e no filtro: "ZIP 10027". Vazio onde o código já se explica. */
  label: Record<Lang, string>
  /** Como o país chama o código, nas frases. */
  word: Record<Lang, string>
}

const compact = (typed: string) => typed.replace(/[^a-z\d]/gi, '').toUpperCase()

/** Só números: a tabela guarda os `kept` primeiros, e os três primeiros ainda dão a região. */
const numeric = (table: string, digits: number, kept = digits, pattern = new RegExp(`^\\d{${digits}}$`)): PostalFormat => ({
  table: () => table,
  pattern,
  keys: (typed) => {
    const code = compact(typed).slice(0, kept)
    return Array.from({ length: code.length - 2 }, (_, cut) => code.slice(0, code.length - cut))
  },
})

/** "SW1A 1AA": o distrito (SW1A) e o setor (1). O espaço separa os dois: sem ele, SW1 1 e SW11 seriam o mesmo código. */
const BRITISH_CODE = /^([a-z]{1,2}\d[a-z\d]?)(?: ?(\d)[a-z]{2})?$/i
const british: PostalFormat = {
  table: () => 'GB',
  pattern: BRITISH_CODE,
  keys: (typed) => {
    const [, district = '', sector] = BRITISH_CODE.exec(typed.toUpperCase()) ?? []
    return sector ? [`${district} ${sector}`, `${district} `] : [`${district} `]
  },
}

/** Os três primeiros caracteres bastam: é o que o Canadá e a Irlanda publicam. */
const firstThree = (table: string, pattern: RegExp): PostalFormat => ({ table: () => table, pattern, keys: (typed) => [compact(typed).slice(0, 3)] })

/** "D02 X285", na República, ou o código britânico, na Irlanda do Norte. */
const eircode = firstThree('IE', /^(?:[ac-fhknprtv-y]\d{2}|d6w)(?: ?[a-z\d]{4})?$/i)
const irish: PostalFormat = {
  pattern: new RegExp(`${eircode.pattern.source}|^bt\\d{1,2}(?: ?\\d[a-z]{2})?$`, 'i'),
  table: (typed) => (/^bt/i.test(typed) ? british : eircode).table(typed),
  keys: (typed) => (/^bt/i.test(typed) ? british : eircode).keys(typed),
}

const none = { pt: '', en: '' }
const named = (pt: string, en: string) => ({ pt, en })
const ZIP = { ...numeric('US', 5, 5, /^\d{5}(?:-\d{4})?$/), label: named('ZIP', 'ZIP'), word: named('ZIP', 'ZIP code') }
const BRITISH = { ...british, label: none, word: named('código postal', 'postcode') }
const POSTCODE = { label: named('código postal', 'postcode'), word: named('código postal', 'postcode') }
const POSTAL_CODE = { label: named('código postal', 'postal code'), word: named('código postal', 'postal code') }

/** Os países onde a busca entende o código postal. */
export const POSTAL_SYSTEMS: Record<string, PostalSystem> = {
  // Os cinco primeiros números dão o bairro, ou a cidade inteira onde há um CEP só.
  BR: { ...numeric('BR', 8, 5, /^\d{5}-?\d{3}$/), label: named('CEP', 'CEP'), word: named('CEP', 'postcode') },
  US: ZIP,
  PR: ZIP,
  VI: ZIP,
  CA: { ...firstThree('CA', /^[a-z]\d[a-z](?: ?\d[a-z]\d)?$/i), label: none, word: named('código postal', 'postal code') },
  ENG: BRITISH,
  SCT: BRITISH,
  WLS: BRITISH,
  IM: BRITISH,
  JE: BRITISH,
  GG: BRITISH,
  IE: { ...irish, label: none, word: named('código postal', 'Eircode') },
  AU: { ...numeric('AU', 4), ...POSTCODE },
  NZ: { ...numeric('NZ', 4), ...POSTCODE },
  MY: { ...numeric('MY', 5), label: POSTAL_CODE.label, word: POSTCODE.word },
  ZA: { ...numeric('ZA', 4), ...POSTAL_CODE },
  MX: { ...numeric('MX', 5), ...POSTAL_CODE },
  // Em Singapura cada prédio tem o seu; os três primeiros números dão a vizinhança.
  SG: { ...numeric('SG', 6, 3), ...POSTAL_CODE },
  JP: { ...numeric('JP', 7, 5, /^\d{3}-?\d{4}$/), ...POSTAL_CODE },
  KR: { ...numeric('KR', 5), ...POSTAL_CODE },
  DE: { ...numeric('DE', 5), ...POSTAL_CODE },
  ES: { ...numeric('ES', 5), ...POSTAL_CODE },
  FR: { ...numeric('FR', 5), ...POSTAL_CODE },
  IT: { ...numeric('IT', 5), ...POSTAL_CODE },
  AT: { ...numeric('AT', 4), ...POSTAL_CODE },
  BE: { ...numeric('BE', 4), ...POSTAL_CODE },
  CH: { ...numeric('CH', 4), ...POSTAL_CODE },
  // "1012 AB": os quatro números bastam.
  NL: { ...numeric('NL', 4, 4, /^\d{4}(?: ?[a-z]{2})?$/i), ...POSTAL_CODE },
}

/** O sistema do país, se o que foi digitado é um código postal de lá. */
const systemOf = (typed: string, country: string) => {
  const system = POSTAL_SYSTEMS[country]
  return system?.pattern.test(typed.trim()) ? system : undefined
}
export const isPostalCode = (typed: string, country: string) => Boolean(systemOf(typed, country))

/** "CEP 50050-000", "SW1A 1AA". */
export const postalLabel = (typed: string, country: string, lang: Lang) => `${POSTAL_SYSTEMS[country]?.label[lang] ?? ''} ${typed.trim().toUpperCase()}`.trim()

/** Arquivo da parte da tabela onde o código está; `null` se não for um código postal do país. */
export function postalFile(typed: string, country: string): string | null {
  const system = systemOf(typed, country)
  if (!system) return null
  const code = typed.trim()
  return `codigos-postais/${system.table(code)}/${system.keys(code)[0]![0]}`
}

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]!
/** O meio de vários pontos: um código com o ponto errado não o tira do lugar. */
export const middleOf = (points: Point[]): Point => ({ lat: median(points.map(({ lat }) => lat)), lng: median(points.map(({ lng }) => lng)) })

/** Onde fica o código digitado, pelas linhas já carregadas. */
export function postalPoint(typed: string, country: string, rows: PostalRow[]): Point | null {
  const system = systemOf(typed, country)
  for (const key of system?.keys(typed.trim()) ?? []) {
    const found = rows.filter(([code]) => code.startsWith(key))
    if (found.length) return middleOf(found.map(([, lat, lng]) => ({ lat, lng })))
  }
  return null
}
