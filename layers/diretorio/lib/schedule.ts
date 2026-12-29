import type { Item } from './directory'
import type { Service } from './types'
import type { Text } from './text'
import { capitalize } from './normalize'

export type Period = 'morning' | 'afternoon' | 'evening'

export const hourOf = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60

export const periodOf = (time: string): Period => (hourOf(time) < 12 ? 'morning' : hourOf(time) < 18 ? 'afternoon' : 'evening')

/** Só os cultos: ficam de fora estudos, células e horários de dias úteis que parecem de secretaria. */
export const worshipServices = (item: Pick<Item, 'services'>): Service[] => item.services.filter((service) => !service.kind)

/** Dia da semana (0 = domingo) e hora, agora, no fuso do país. */
export function nowIn(timezone = 'UTC', date = new Date()): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(
    date,
  )
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday')), hour: Number(part('hour')) + Number(part('minute')) / 60 }
}

/** Dias até o próximo culto daquele dia e hora: 7 quando o de hoje já passou. */
function daysUntil(service: Service, now: { day: number; hour: number }): number {
  const days = (service.day - now.day + 7) % 7
  return !days && hourOf(service.time) <= now.hour ? 7 : days
}

/** Data e hora do próximo culto no fuso do país, sem o deslocamento: "2027-01-03T10:00". */
export function nextDate(service: Service, timezone = 'UTC', date = new Date()): string {
  const day = new Date(date.getTime() + daysUntil(service, nowIn(timezone, date)) * 24 * 60 * 60 * 1000)
  return `${new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(day)}T${service.time}`
}

export interface NextService {
  service: Service
  /** Quantos dias faltam. */
  inDays: number
}

/** O próximo culto. Fica de fora o que não é toda semana, porque a data dependeria do mês. */
export function nextService(item: Pick<Item, 'services'>, now: { day: number; hour: number }): NextService | null {
  let best: (NextService & { at: number }) | null = null
  for (const service of worshipServices(item)) {
    if (service.weeks?.length) continue
    const inDays = daysUntil(service, now)
    const at = inDays * 24 + hourOf(service.time)
    if (!best || at < best.at) best = { service, inDays, at }
  }
  return best && { service: best.service, inDays: best.inDays }
}

/** Horários agrupados por dia, dos cultos de toda semana quando houver algum. */
export function byDay(item: Pick<Item, 'services'>, preferred: number[] = []): Array<{ day: number; times: string[] }> {
  const all = worshipServices(item)
  const weekly = all.filter((service) => !service.weeks?.length)
  const days = new Map<number, Set<string>>()
  for (const service of weekly.length ? weekly : all) {
    if (!days.has(service.day)) days.set(service.day, new Set())
    days.get(service.day)!.add(service.time)
  }
  return [...days]
    .map(([day, times]) => ({ day, times: [...times].sort() }))
    .sort((a, b) => Number(preferred.includes(b.day)) - Number(preferred.includes(a.day)) || a.day - b.day)
}

export function joinTimes(times: string[], t: Text): string {
  const shown = times.map(t.common.clock)
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')}${t.common.and}${shown.at(-1)}` : (shown[0] ?? '')
}

/** "Domingo 10:00 e 18:00", para sugestões e textos de uma linha. */
export function scheduleLine(item: Pick<Item, 'services'>, t: Text, preferred: number[] = []): string {
  const first = byDay(item, preferred)[0]
  return first ? `${capitalize(t.days.long[first.day]!)} ${joinTimes(first.times, t)}` : ''
}

/** "domingo, 10:00" e "hoje", "amanhã" ou "em 3 dias". */
export const serviceWhen = (next: NextService, t: Text) => `${t.days.long[next.service.day]}, ${t.common.clock(next.service.time)}`
export const serviceIn = (next: NextService, t: Text) =>
  next.inDays === 0 ? t.common.today : next.inDays === 1 ? t.common.tomorrow : t.common.inDays(next.inDays)
