import type { Item } from './directory'
import type { Service } from './types'
import type { Text } from './text'
import { capitalize } from './normalize'

export type Period = 'morning' | 'afternoon' | 'evening'

export const hourOf = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60

export const periodOf = (time: string): Period => (hourOf(time) < 12 ? 'morning' : hourOf(time) < 18 ? 'afternoon' : 'evening')

/** Só os cultos: ficam de fora estudos, células e horários de dias úteis que parecem de secretaria. */
export const worshipServices = (item: Pick<Item, 'services'>): Service[] => item.services.filter((service) => !service.kind)

/** Dia da semana (0 = domingo) e hora, no fuso do país. Sem a data, só dá para saber dos cultos de toda semana. */
export interface Now {
  day: number
  hour: number
  /** "2027-01-03" */
  date?: string
}

export function nowIn(timezone = 'UTC', date = new Date()): Required<Now> {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  return {
    day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday')),
    hour: Number(part('hour')) + Number(part('minute')) / 60,
    date: `${part('year')}-${part('month')}-${part('day')}`,
  }
}

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10)

/** Se a data cai numa das semanas do culto: "1º e 3º domingo", ou o último (-1). */
function inWeeks(date: string, weeks: number[]): boolean {
  const day = Number(date.slice(8))
  const isLast = addDays(date, 7).slice(5, 7) !== date.slice(5, 7)
  return weeks.includes(Math.ceil(day / 7)) || (isLast && weeks.includes(-1))
}

/** De um quinto domingo ao outro podem passar 17 semanas. */
const MAX_WEEKS = 18

/** Dias até o próximo culto daquele dia e hora: 7 quando o de hoje já passou. Nulo quando a data não se sabe. */
function daysUntil(service: Service, now: Now): number | null {
  const days = (service.day - now.day + 7) % 7
  const first = !days && hourOf(service.time) <= now.hour ? 7 : days
  if (!service.weeks?.length) return first
  if (!now.date) return null
  for (let week = 0; week < MAX_WEEKS; week++) if (inWeeks(addDays(now.date, first + week * 7), service.weeks)) return first + week * 7
  return null
}

/** Data e hora do próximo culto no fuso do país, sem o deslocamento: "2027-01-03T10:00". */
export function nextDate(service: Service, timezone = 'UTC', date = new Date()): string {
  const now = nowIn(timezone, date)
  return `${addDays(now.date, daysUntil(service, now) ?? 0)}T${service.time}`
}

export interface NextService {
  service: Service
  /** Quantos dias faltam. */
  inDays: number
  date?: string
}

/** O próximo culto, contando os que são só em algumas semanas do mês. */
export function nextService(item: Pick<Item, 'services'>, now: Now): NextService | null {
  let best: (NextService & { at: number }) | null = null
  for (const service of worshipServices(item)) {
    const inDays = daysUntil(service, now)
    if (inDays === null) continue
    const at = inDays * 24 + hourOf(service.time)
    if (!best || at < best.at) best = { service, inDays, at, ...(now.date && { date: addDays(now.date, inDays) }) }
  }
  if (!best) return null
  const { at: _, ...next } = best
  return next
}

export interface DayTimes {
  day: number
  times: string[]
  /** Semanas do mês, quando não é toda semana; -1 é a última. */
  weeks?: number[]
}

const inOrder = (weeks: number[]) => [...new Set(weeks)].sort((a, b) => (a < 0 ? 9 : a) - (b < 0 ? 9 : b))
const isEveryWeek = (weeks: number[]) => [1, 2, 3, 4].every((week) => weeks.includes(week))

/**
 * Horários por dia. O culto que muda de forma a cada semana, mas é sempre à mesma hora,
 * conta como de toda semana. O domingo mostra também os que são só em algumas; nos outros
 * dias, só quando não há nenhum de toda semana.
 */
export function byDay(item: Pick<Item, 'services'>, preferred: number[] = []): DayTimes[] {
  const days = new Map<number, Map<string, number[] | null>>()
  for (const { day, time, weeks } of worshipServices(item)) {
    const times = days.get(day) ?? days.set(day, new Map()).get(day)!
    const known = times.get(time)
    times.set(time, !weeks?.length || known === null ? null : [...(known ?? []), ...weeks])
  }
  const entries: DayTimes[] = []
  for (const [day, times] of days) {
    const weekly: string[] = []
    const some = new Map<string, DayTimes>()
    for (const [time, weeks] of [...times].sort(([a], [b]) => a.localeCompare(b))) {
      if (!weeks || isEveryWeek(weeks)) weekly.push(time)
      else {
        const sorted = inOrder(weeks)
        const entry = some.get(sorted.join())
        if (entry) entry.times.push(time)
        else some.set(sorted.join(), { day, times: [time], weeks: sorted })
      }
    }
    if (weekly.length) entries.push({ day, times: weekly })
    if (!weekly.length || !day) entries.push(...[...some.values()].sort((a, b) => b.weeks!.length - a.weeks!.length || a.weeks![0]! - b.weeks![0]!))
  }
  return entries.sort((a, b) => Number(preferred.includes(b.day)) - Number(preferred.includes(a.day)) || a.day - b.day)
}

export function joinTimes(times: string[], t: Text): string {
  const shown = times.map(t.common.clock)
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')}${t.common.and}${shown.at(-1)}` : (shown[0] ?? '')
}

/** A única semana que falta: "2º, 3º, 4º e 5º" é "menos o 1º". */
function onlyMissing(weeks: number[]): number | undefined {
  const missing = [1, 2, 3, 4].filter((week) => !weeks.includes(week))
  return missing.length === 1 && (weeks.includes(5) || weeks.includes(-1)) ? missing[0] : undefined
}

/** "1º e 3º" ou "menos o 1º", para a nota ao lado da hora. */
export function weeksNote(weeks: number[] | undefined, day: number, t: Text): string {
  if (!weeks?.length) return ''
  const missing = onlyMissing(weeks)
  return missing ? t.days.except(missing, day) : t.days.nth(inOrder(weeks), day)
}

/** "Domingo 10:00 e 18:00", "1º e 3º domingo 09:30", "Domingo 10:00, menos o 1º". */
export function dayTimes({ day, times, weeks }: DayTimes, t: Text, length: 'long' | 'short' = 'long'): string {
  const name = t.days[length][day]!
  const hours = joinTimes(times, t)
  if (!weeks) return `${name} ${hours}`
  const note = weeksNote(weeks, day, t)
  return onlyMissing(weeks) ? `${name} ${hours}, ${note}` : `${note} ${name} ${hours}`
}

/** O primeiro dia com seus horários, para sugestões e textos de uma linha. */
export function scheduleLine(item: Pick<Item, 'services'>, t: Text, preferred: number[] = []): string {
  const first = byDay(item, preferred)[0]
  return first ? capitalize(dayTimes(first, t)) : ''
}

/** "domingo, 10:00"; quando não é nesta semana, com a data: "domingo, 17 de janeiro, 10:00". */
export const serviceWhen = (next: NextService, t: Text) =>
  [t.days.long[next.service.day], next.inDays > 6 && next.date && t.common.date(next.date), t.common.clock(next.service.time)].filter(Boolean).join(', ')
export const serviceIn = (next: NextService, t: Text) =>
  next.inDays === 0 ? t.common.today : next.inDays === 1 ? t.common.tomorrow : t.common.inDays(next.inDays)
