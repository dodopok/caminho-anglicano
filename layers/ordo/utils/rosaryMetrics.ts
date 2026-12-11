import type { RosaryMetricsResponse, RosaryTopLine, RosaryTotals } from '../types/rosaryMetrics'

/**
 * Prática › Rosários: the words and the order of everything the rosary
 * metrics show. Pure, so the screen only draws.
 */

export const PRACTICE_SECTIONS = [
  { id: 'oficios', label: 'Ofícios' },
  { id: 'rosarios', label: 'Rosários' }
] as const
export type PracticeSection = typeof PRACTICE_SECTIONS[number]['id']

export const KIND_LABELS: Record<string, string> = {
  catalog: 'Do acervo',
  custom: 'Criados pela pessoa'
}

export const SOURCE_LABELS: Record<string, string> = {
  app: 'App',
  web: 'Web',
  car: 'No carro',
  watch: 'Relógio'
}

export const END_REASON_LABELS: Record<string, string> = {
  completed: 'Chegaram ao fim',
  closed: 'Fecharam antes do fim',
  background: 'Saíram do app',
  interrupted: 'Foram interrompidos'
}

/** How far into the rosary a prayer went, in the order of the beads. */
export const PROGRESS_BUCKETS = [
  { bucket: '0-25', label: 'Até um quarto' },
  { bucket: '25-50', label: 'Até a metade' },
  { bucket: '50-75', label: 'Até três quartos' },
  { bucket: '75-99', label: 'Quase até o fim' },
  { bucket: '100', label: 'Até a última conta' }
] as const

export const DURATION_BUCKETS = [
  { bucket: '<5', label: 'Menos de 5 min' },
  { bucket: '5-10', label: '5 a 10 min' },
  { bucket: '10-20', label: '10 a 20 min' },
  { bucket: '20-30', label: '20 a 30 min' },
  { bucket: '30+', label: 'Mais de 30 min' }
] as const

/** Sunday first, as the API counts (`wday`). */
export const WEEKDAYS = [
  { short: 'dom', long: 'Domingo' },
  { short: 'seg', long: 'Segunda' },
  { short: 'ter', long: 'Terça' },
  { short: 'qua', long: 'Quarta' },
  { short: 'qui', long: 'Quinta' },
  { short: 'sex', long: 'Sexta' },
  { short: 'sáb', long: 'Sábado' }
] as const

const num = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) ? value : 0

/** Nobody prayed a rosary in the period (or the API sent no totals). */
export const nothingPrayed = (response: RosaryMetricsResponse | null | undefined) => !num(response?.totals?.sessions)

/** Share of the prayers that reached the last bead, 0–100; null without prayers. */
export const completionPercent = (totals: RosaryTotals | null | undefined) => {
  const sessions = num(totals?.sessions)
  return sessions ? Math.round(num(totals?.completed) / sessions * 1000) / 10 : null
}

export const minutesText = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (value < 1) return 'menos de 1 min'
  if (value < 60) return `${value.toLocaleString('pt-BR', { maximumFractionDigits: value < 10 ? 1 : 0 })} min`
  const hours = Math.floor(value / 60)
  const minutes = Math.round(value % 60)
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`
}

/** Total minutes as hours once they pass a few hours: "1.240 h". */
export const totalTimeText = (minutes: number | null | undefined) => {
  const value = num(minutes)
  if (value < 180) return `${Math.round(value).toLocaleString('pt-BR')} min`
  return `${Math.round(value / 60).toLocaleString('pt-BR')} h`
}

const humanizeSlug = (slug: string | null) => slug
  ? slug.replace(/[-_]+/g, ' ').replace(/^\w/, letter => letter.toUpperCase())
  : 'Rosário sem nome'

export interface RosaryRankRow {
  key: string
  label: string
  /** Under the private line's name: why it has no name. */
  note: string | null
  /** A custom rosary its author published for everyone: drawn with a quiet "da comunidade" tag. */
  community: boolean
  /** The private custom rosaries summed: drawn apart, never with a name. */
  private: boolean
  sessions: number
  people: number
  completion: number | null
  avgMinutes: number | null
  share: number
}

/**
 * The ranking, most prayed first. A private custom rosary never has a name
 * here: the API sums them on one line, and that line goes last whatever its
 * size, so it never reads as "the favourite rosary".
 */
export const rankingRows = (lines: RosaryTopLine[] | null | undefined, total: number): RosaryRankRow[] => {
  const rows = (lines || []).map((line, index) => {
    const isPrivate = line.rosary_kind === 'custom' && !line.title && !line.published_custom
    return {
      key: line.rosary_slug || `${line.rosary_kind}-${index}`,
      label: isPrivate ? 'Rosários personalizados (privados)' : (line.title || humanizeSlug(line.rosary_slug)),
      note: isPrivate ? 'somados, sem o nome de nenhum' : null,
      community: Boolean(line.published_custom),
      private: isPrivate,
      sessions: num(line.sessions),
      people: num(line.people),
      completion: num(line.sessions) ? Math.round(num(line.completed) / num(line.sessions) * 1000) / 10 : null,
      avgMinutes: line.avg_minutes ?? (num(line.sessions) ? num(line.minutes) / num(line.sessions) : null),
      share: total ? num(line.sessions) / total : 0
    }
  })
  return [
    ...rows.filter(row => !row.private).sort((a, b) => b.sessions - a.sessions || b.people - a.people),
    ...rows.filter(row => row.private)
  ]
}

export interface BucketItem {
  key: string
  label: string
  value: number
}

/** Fixed buckets in their own order; a bucket the API left out counts zero. */
export const bucketItems = (
  rows: Array<{ bucket: string; sessions: number }> | null | undefined,
  buckets: ReadonlyArray<{ bucket: string; label: string }>
): BucketItem[] => {
  const map = new Map((rows || []).map(row => [row.bucket, num(row.sessions)]))
  return buckets.map(item => ({ key: item.bucket, label: item.label, value: map.get(item.bucket) || 0 }))
}

/** Labelled lines of a breakdown (kind, source, end reason), biggest first. */
export const labelledItems = (
  rows: Array<Record<string, unknown> & { sessions: number }> | null | undefined,
  key: string,
  labels: Record<string, string>
): BucketItem[] => (rows || [])
  .map(row => {
    const id = String(row[key] ?? '')
    return { key: id, label: labels[id] || id || 'Sem registro', value: num(row.sessions) }
  })
  .filter(item => item.value > 0)
  .sort((a, b) => b.value - a.value)

export interface HourPoint {
  key: string
  tick: string
  title: string
  value: number
  strong: boolean
}

export const hourPoints = (rows: RosaryMetricsResponse['by_hour']): HourPoint[] => {
  const map = new Map((rows || []).map(row => [Number(row.hour), num(row.sessions)]))
  return Array.from({ length: 24 }, (_, hour) => ({
    key: String(hour),
    tick: `${hour}h`,
    title: `Das ${hour}h às ${hour + 1}h`,
    value: map.get(hour) || 0,
    strong: false
  }))
}

export const weekdayPoints = (rows: RosaryMetricsResponse['by_weekday']): HourPoint[] => {
  const map = new Map((rows || []).map(row => [Number(row.weekday), num(row.sessions)]))
  return WEEKDAYS.map((day, index) => ({
    key: String(index),
    tick: day.short,
    title: day.long,
    value: map.get(index) || 0,
    strong: index === 0
  }))
}

/** The busiest point of a series, or null when everything is zero. */
export const peakOf = <T extends { value: number }>(points: T[]): T | null => {
  const best = points.reduce<T | null>((top, point) => !top || point.value > top.value ? point : top, null)
  return best && best.value > 0 ? best : null
}
