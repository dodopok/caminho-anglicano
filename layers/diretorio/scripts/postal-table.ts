import type { PostalRow } from '../lib/postal'
import { POSTAL_SYSTEMS } from '../lib/postal'

/**
 * Junta endereços e códigos postais numa tabela com um ponto por código. O ponto é a mediana dos
 * endereços, e não a média: um endereço com a coordenada errada não o tira do lugar. São mais de 100
 * milhões no Brasil, e por isso cada código guarda só quantos endereços há em cada milésimo de grau
 * (uns 100 metros), e não cada um deles.
 */
const SCALE = 1000
type Counts = Map<number, number>

const count = (counts: Counts, bin: number, more = 1) => counts.set(bin, (counts.get(bin) ?? 0) + more)
function median(counts: Counts): number {
  const bins = [...counts].sort(([a], [b]) => a - b)
  const half = bins.reduce((sum, [, amount]) => sum + amount, 0) / 2
  let passed = 0
  for (const [bin, amount] of bins) if ((passed += amount) >= half) return bin / SCALE
  throw new Error('Código sem nenhum ponto')
}

/** O que já foi somado, para guardar em disco e juntar depois. */
export type PostalCounts = Array<[code: string, lat: Array<[number, number]>, lng: Array<[number, number]>]>

export interface PostalTable {
  /** Soma um endereço; `false` se o código não é do país ou falta o ponto. */
  add: (code: string, lat: number, lng: number) => boolean
  merge: (counts: PostalCounts) => void
  counts: () => PostalCounts
  /** Uma linha por código, na ordem, separadas pelo primeiro caractere: o nome de cada arquivo. */
  files: () => Map<string, PostalRow[]>
}

/** `country` diz o formato do código. Quem lê a tabela no site usa o mesmo (`lib/postal.ts`). */
export function createPostalTable(country: string): PostalTable {
  const system = POSTAL_SYSTEMS[country]!
  const codes = new Map<string, { lat: Counts; lng: Counts }>()
  const entry = (code: string) => {
    let counts = codes.get(code)
    if (!counts) codes.set(code, (counts = { lat: new Map(), lng: new Map() }))
    return counts
  }
  return {
    add(code, lat, lng) {
      if (!system.pattern.test(code) || !Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return false
      const counts = entry(system.keys(code)[0]!)
      count(counts.lat, Math.round(lat * SCALE))
      count(counts.lng, Math.round(lng * SCALE))
      return true
    },
    merge(more) {
      for (const [code, lat, lng] of more) {
        const counts = entry(code)
        for (const [bin, amount] of lat) count(counts.lat, bin, amount)
        for (const [bin, amount] of lng) count(counts.lng, bin, amount)
      }
    },
    counts: () => [...codes].map(([code, { lat, lng }]) => [code, [...lat], [...lng]]),
    files() {
      const files = new Map<string, PostalRow[]>()
      for (const code of [...codes.keys()].sort()) {
        const { lat, lng } = codes.get(code)!
        const row: PostalRow = [code, median(lat), median(lng)]
        const file = files.get(code[0]!)
        if (file) file.push(row)
        else files.set(code[0]!, [row])
      }
      return files
    },
  }
}

/** Linha dos arquivos do GeoNames, separada por tabulação. */
export function readGeoNames(line: string): [code: string, lat: number, lng: number] | null {
  const fields = line.split('\t')
  return fields[9] && fields[10] ? [fields[1]!, Number(fields[9]), Number(fields[10])] : null
}

/** Lê o CNEFE, o cadastro de endereços do Censo 2022: a primeira linha diz em que coluna está cada dado. */
export function cnefeReader(header: string): (line: string) => [code: string, lat: number, lng: number] {
  const names = header.replace(/^\uFEFF/, '').replaceAll('"', '').trim().split(';')
  const [code, lat, lng] = ['CEP', 'LATITUDE', 'LONGITUDE'].map((name) => {
    const at = names.indexOf(name)
    if (at < 0) throw new Error(`O CNEFE não tem a coluna ${name}`)
    return at
  }) as [number, number, number]
  const number = (field = '') => (field ? Number(field.replace(',', '.')) : Number.NaN)
  return (line) => {
    const fields = line.replaceAll('"', '').split(';', Math.max(code, lat, lng) + 1)
    return [(fields[code] ?? '').padStart(8, '0'), number(fields[lat]), number(fields[lng])]
  }
}
