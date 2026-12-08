/**
 * `GET /api/v1/admin/rosary/metrics` (estevao-api): every rosary prayed by a
 * signed-in person, one row per prayer (`rosary_sessions`), summed for the
 * period. Unlike Uso's telemetry it is the API's own record, like the offices
 * prayed.
 */
export interface RosaryTotals {
  sessions: number
  completed: number
  /** Sent by the API; the panel works the rate out from `completed / sessions`. */
  completion_rate?: number | null
  people: number
  minutes: number
  avg_minutes: number | null
  median_minutes: number | null
  per_person: number | null
}

export type RosaryKind = 'catalog' | 'custom'

export interface RosaryDay {
  date: string
  sessions: number
  completed?: number
  people?: number
  minutes?: number
}

/**
 * A catalogue rosary, a custom one its author published for everyone
 * (`published_custom`, with its own name), or the private custom ones summed
 * on one line with no title.
 */
export interface RosaryTopLine {
  rosary_kind: RosaryKind
  rosary_slug: string | null
  title: string | null
  published_custom?: boolean
  sessions: number
  completed: number
  people: number
  minutes: number
  avg_minutes: number | null
}

export interface RosaryMetricsResponse {
  period?: { start_date: string; end_date: string; days?: number }
  totals: RosaryTotals
  previous?: RosaryTotals | null
  by_day?: RosaryDay[]
  top_rosaries?: RosaryTopLine[]
  by_kind?: Array<{ rosary_kind: RosaryKind; sessions: number; people?: number }>
  by_source?: Array<{ source: string; sessions: number; people?: number }>
  by_hour?: Array<{ hour: number; sessions: number }>
  /** 0 is Sunday, as Ruby's `wday`. */
  by_weekday?: Array<{ weekday: number; sessions: number }>
  progress?: Array<{ bucket: string; sessions: number }>
  durations?: Array<{ bucket: string; sessions: number }>
  end_reasons?: Array<{ end_reason: string; sessions: number }>
}
