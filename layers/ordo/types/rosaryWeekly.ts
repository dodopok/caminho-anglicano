/**
 * Contract of `GET/PUT/DELETE /api/v1/admin/rosary_weekly` (estevao-api): the
 * rosary of the week that someone without Ordo+ may pray, one per week
 * (Sunday to Saturday). The API decides it from the liturgical calendar, and
 * a choice made here wins over the calendar for that week.
 */
export type RosaryWeekSource = 'calendar' | 'override'

export interface RosaryWeekUsage {
  /** `rosary_started` of this rosary in the week. */
  sessions: number
  /** Sum of each day's distinct people who started it. */
  people_days: number
}

export interface RosaryWeek {
  /** Always a Sunday (`YYYY-MM-DD`). */
  week_start: string
  /** The Saturday after it. */
  week_end: string
  calendar_slug: string
  override_slug: string | null
  /** The one in force: the override when there is one, else the calendar's. */
  slug: string
  source: RosaryWeekSource
  /** The CMS name (pt-BR); null when the CMS did not answer. */
  title: string | null
  /** Null for weeks that have not started. */
  usage: RosaryWeekUsage | null
}

export interface RosaryWeekChoice {
  slug: string
  title: string
  category: string | null
}

export interface RosaryWeeklyResponse {
  current_week_start: string
  weeks: RosaryWeek[]
  /** The catalogue a week can be switched to; empty when the CMS did not answer. */
  choices: RosaryWeekChoice[]
}

export interface RosaryWeeklyQuery {
  /** Any date; the API snaps it to its Sunday. */
  from?: string
  /** 1..26, default 10. */
  weeks?: number
}
