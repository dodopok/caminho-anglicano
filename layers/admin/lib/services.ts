import type { Service } from '../../diretorio/lib/types'

export const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const isFeminine = (day: number) => day > 0 && day < 6
const ordinal = (week: number, day: number) => (week === -1 ? (isFeminine(day) ? 'última' : 'último') : `${week}${isFeminine(day) ? 'ª' : 'º'}`)
const joinAnd = (parts: string[]) => parts.join(', ').replace(/, ([^,]*)$/, ' e $1')

/** "1º e 3º domingo, 10:00 (Santa Ceia)". */
export function serviceText(service: Service): string {
  if (service.kind === 'note') return service.label ?? ''
  const day = DAYS[service.day] ?? ''
  const when = service.weeks?.length ? `${joinAnd(service.weeks.map((week) => ordinal(week, service.day)))} ${day.toLowerCase()}` : day
  return `${when}, ${service.time}${service.label ? ` (${service.label})` : ''}${service.kind === 'activity' ? ', atividade' : service.kind === 'office' ? ', secretaria' : ''}`
}

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** "1º e 3º", "primeiro e último domingo", "todos menos o 5º": as semanas do mês; vazio quando não deu para entender. */
export function parseWeeks(text: string): number[] {
  const words = plain(text)
  const found = new Set<number>()
  for (const [, digit] of words.matchAll(/\b([1-5])(?:\s*[ºª°oa.]|st|nd|rd|th)?(?![\d:h])/g)) found.add(Number(digit))
  ;[['primeir', 'first'], ['segundo', 'second'], ['terceir', 'third'], ['quart[oa]s? (?:doming|seg|ter|qui|sex|sab)', 'fourth'], ['quint[oa]s? (?:doming|seg|ter|qua|sex|sab)', 'fifth']]
    .forEach((names, index) => new RegExp(`\\b(${names.join('|')})`).test(words) && found.add(index + 1))
  if (/\bultim|\blast\b/.test(words)) found.add(-1)
  const weeks = [...found].sort((a, b) => (a < 0 ? 9 : a) - (b < 0 ? 9 : b))
  return /\bmenos\b|\bexceto\b|\bexcept\b/.test(words) && weeks.length ? [1, 2, 3, 4, 5].filter((week) => !weeks.includes(week)) : weeks
}

const DAY_WORDS: Array<[RegExp, number]> = [
  [/\bdomin|\bdom\b|\bsunday/, 0], [/\bsegunda|\bseg\b|\bmonday/, 1], [/\bterca|\bter\b|\btuesday/, 2], [/\bquarta|\bqua\b|\bwednesday/, 3],
  [/\bquinta|\bqui\b|\bthursday/, 4], [/\bsexta|\bsex\b|\bfriday/, 5], [/\bsabado|\bsab\b|\bsaturday/, 6],
]

/** "19h30", "10:00", "7pm", "9h": sempre `HH:MM`. */
export function parseTimes(text: string): string[] {
  const times: string[] = []
  for (const [, hour, a, b, half] of plain(text).matchAll(/\b(\d{1,2})(?:\s*[:h]\s*([0-5]\d)(?!\d)|\s*h(?:oras?|rs?)?\b|[:.]([0-5]\d)|(?=\s*[ap]m\b))(?:\s*([ap]m)\b)?/g)) {
    let value = Number(hour)
    if (half === 'pm' && value < 12) value += 12
    if (half === 'am' && value === 12) value = 0
    if (value < 24) times.push(`${String(value).padStart(2, '0')}:${a ?? b ?? '00'}`)
  }
  return times
}

export const sortServices = (services: Service[]) =>
  [...services].sort((a, b) => Number(a.kind === 'note') - Number(b.kind === 'note') || (a.day ?? 9) - (b.day ?? 9) || (a.time ?? '').localeCompare(b.time ?? ''))

/** Horários escritos à mão, uma linha ou frase por dia: "Domingos às 9h e 18h; quartas 19h30". */
export function parseServices(text: string): Service[] {
  const services: Service[] = []
  let days: number[] = []
  for (const part of text.split(/[\n;|]|\.\s|,\s*(?=(?:dom|seg|ter[cç]|qua|qui|sex|s[aá]b|sun|mon|tue|wed|thu|fri|sat))/i)) {
    const words = plain(part)
    const named = DAY_WORDS.filter(([pattern]) => pattern.test(words)).map(([, day]) => day)
    if (named.length) days = named
    const weeks = named.length ? parseWeeks(words.replace(/\d{1,2}\s*[:h]\s*\d{0,2}/g, ' ').replace(/\b(segunda|quarta|quinta)(-feira|s)?\b/g, ' ')) : []
    for (const time of parseTimes(part))
      for (const day of days) if (!services.some((other) => other.day === day && other.time === time)) services.push({ day, time, ...(weeks.length && { weeks }) })
  }
  return sortServices(services)
}
