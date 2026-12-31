import { hourOf } from './schedule'
import type { Church, Service } from './types'

/** O livro de 1662. Na Inglaterra, "BCP" e "Prayer Book" querem dizer ele, e não a liturgia em geral. */
export const BCP = 'loc_1662_en'
const COMMON_WORSHIP = 'cw_2005_en'

/** Como a pesquisa escreve o livro no nome do culto: "Holy Communion, BCP". */
const isBcp = ({ label }: Service) => /, BCP$/.test(label ?? '')

/** A última semana do mês (-1) conta como a quarta. */
const weeksOf = ({ weeks }: Service) => (weeks?.length ? weeks.map((week) => (week < 0 ? 4 : week)) : [1, 2, 3, 4, 5])

/**
 * O culto principal de cada domingo do mês: de manhã, entre 9h e 13h, no horário que mais se repete;
 * no empate, o mais perto das 10h30. Sem culto de manhã, vale o da tarde ou da noite. Quando a lista só
 * tem o das 8h com o da noite, falta o principal, e não adivinhamos.
 */
export function mainServices(services: Service[] = []): Service[] {
  const sunday = services.filter(({ day, kind }) => day === 0 && !kind)
  const morning = sunday.filter(({ time }) => hourOf(time) >= 9 && hourOf(time) < 13)
  const later = sunday.filter(({ time }) => hourOf(time) >= 13)
  if (!morning.length && later.length < sunday.length) return []
  const pool = morning.length ? morning : later
  const span = new Map<string, Set<number>>()
  for (const service of pool) span.set(service.time, new Set([...(span.get(service.time) ?? []), ...weeksOf(service)]))
  const first = (a: Service, b: Service) =>
    span.get(b.time)!.size - span.get(a.time)!.size || Math.abs(hourOf(a.time) - 10.5) - Math.abs(hourOf(b.time) - 10.5) || a.time.localeCompare(b.time)
  return [1, 2, 3, 4, 5].flatMap((week) => pool.filter((service) => weeksOf(service).includes(week)).sort(first)[0] ?? [])
}

/**
 * Onde o livro de 1662 aparece: `main` = no culto principal; `sometimes` = no principal, em alguns domingos;
 * `other` = só em outros cultos; `unclear` = em algum culto, sem sabermos qual é o principal.
 */
export type BcpUse = 'main' | 'sometimes' | 'other' | 'unclear'

export function bcpUse({ services, books, mainBook }: Pick<Church, 'services' | 'books' | 'mainBook'>): BcpUse | null {
  if (mainBook) return mainBook === BCP ? 'main' : books?.includes(BCP) ? 'other' : null
  if (!books?.includes(BCP) || !services?.some((service) => !service.kind && isBcp(service))) return null
  const main = mainServices(services)
  const count = main.filter(isBcp).length
  if (!main.length) return 'unclear'
  if (count < main.length) return count ? 'sometimes' : 'other'
  // Todos os que temos são do 1662, mas a página também fala do Common Worship: falta algum.
  return books.includes(COMMON_WORSHIP) ? 'unclear' : 'main'
}

/** Os livros da igreja, com o do culto principal na frente. O que só aparece num culto ocasional não vale como o livro dela. */
export function mainBooks(church: Pick<Church, 'services' | 'books' | 'mainBook'>): string[] {
  const books = church.books ?? []
  const use = bcpUse(church)
  if (use === 'main') return [BCP, ...books.filter((code) => code !== BCP)]
  if (use === 'other' || use === 'unclear') return books.filter((code) => code !== BCP)
  return books
}
