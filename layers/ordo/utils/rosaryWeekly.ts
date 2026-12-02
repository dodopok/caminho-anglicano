import type { RosaryWeek, RosaryWeekChoice } from '../types/rosaryWeekly'

/**
 * The rules of the Oração da semana view, kept out of the component so they
 * can be tested alone: how a week reads, which weeks can still change, and
 * what a week looks like after a choice or after going back to the calendar.
 */

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** `2026-11-29` -> `{ year: 2026, month: 11, day: 29 }`, no time zone involved. */
const parts = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return { year: year!, month: month!, day: day! }
}

/**
 * `29 nov – 5 dez`, with the year only when the week crosses into another
 * one (`27 dez 2026 – 2 jan 2027`). The API's dates are calendar dates in
 * Brasília, so they are read as text, never through the browser's zone.
 */
export const weekRangeLabel = (week: Pick<RosaryWeek, 'week_start' | 'week_end'>) => {
  const start = parts(week.week_start)
  const end = parts(week.week_end)
  const crossesYear = start.year !== end.year
  const left = `${start.day} ${MONTHS[start.month - 1]}${crossesYear ? ` ${start.year}` : ''}`
  const right = `${end.day} ${MONTHS[end.month - 1]}${crossesYear ? ` ${end.year}` : ''}`
  return `${left} – ${right}`
}

/** A week can change until it is over: the current one and those to come. */
export const isEditableWeek = (week: Pick<RosaryWeek, 'week_start'>, currentWeekStart: string) =>
  week.week_start >= currentWeekStart

export const isCurrentWeek = (week: Pick<RosaryWeek, 'week_start'>, currentWeekStart: string) =>
  week.week_start === currentWeekStart

/** `1-domingo-do-advento` -> `1 domingo do advento`, for a title the CMS did not send. */
export const slugAsWords = (slug: string) => slug.replace(/-/g, ' ')

export const titleFor = (slug: string, choices: RosaryWeekChoice[], fallback?: string | null) =>
  choices.find(choice => choice.slug === slug)?.title || fallback || slugAsWords(slug)

/** The week as the API keeps it after a DELETE: the calendar's rosary again. */
export const backToCalendar = (week: RosaryWeek, choices: RosaryWeekChoice[]): RosaryWeek => ({
  ...week,
  override_slug: null,
  slug: week.calendar_slug,
  source: 'calendar',
  title: titleFor(week.calendar_slug, choices)
})

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * The choices that match what was typed (title, slug or category, without
 * accents), the week's current rosary left out. At most `limit`.
 */
export const filterChoices = (choices: RosaryWeekChoice[], search: string, exclude?: string, limit = 8) => {
  const query = normalize(search.trim())
  return choices
    .filter(choice => choice.slug !== exclude)
    .filter(choice => !query || normalize(`${choice.title} ${choice.slug} ${choice.category || ''}`).includes(query))
    .slice(0, limit)
}

/** "11 orações começadas · 9 pessoas-dia", or null when the week has no numbers yet. */
export const usageLabel = (week: Pick<RosaryWeek, 'usage'>) => {
  if (!week.usage) return null
  const { sessions, people_days: peopleDays } = week.usage
  const fmt = (value: number) => value.toLocaleString('pt-BR')
  return `${fmt(sessions)} ${sessions === 1 ? 'oração começada' : 'orações começadas'} · ${fmt(peopleDays)} ${peopleDays === 1 ? 'pessoa-dia' : 'pessoas-dia'}`
}
