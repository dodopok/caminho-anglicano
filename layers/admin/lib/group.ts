import { changesOf, type Change, type ChurchForm, type Names, type Section } from './form'
import { summaryOf } from './notice'
import { suggest, type Suggestion } from './suggest'
import type { InboxItem, PanelCountry, ReportDetails } from './types'

/* ---------- na lista ---------- */

/** Uma linha da caixa: um pedido, ou todos os avisos que esperam sobre a mesma igreja. */
export interface InboxRow { id: string, lead: InboxItem, items: InboxItem[] }

/** Avisos pendentes juntam pela igreja; os resolvidos, pela mudança que os resolveu de uma vez. */
const groupKey = (item: InboxItem) => (item.kind !== 'report' ? item.id : item.status === 'pending' ? item.church?.id ?? item.id : item.event ? `event:${item.event.id}` : item.id)

export function rowsOf(items: InboxItem[]): InboxRow[] {
  const rows = new Map<string, InboxRow>()
  for (const item of items) {
    const key = groupKey(item)
    const row = rows.get(key)
    if (row) row.items.push(item)
    else rows.set(key, { id: item.id, lead: item, items: [item] })
  }
  return [...rows.values()]
}

export function rowText({ lead, items }: InboxRow): { title: string, place: string, line: string } {
  const summary = summaryOf(lead)
  if (items.length === 1) return summary
  const parts = [...new Set(items.map((item) => (item.source === 'report' ? item.body.details?.part?.label : '') || 'Outra coisa'))]
  return { ...summary, line: parts.length > 3 ? `${parts.slice(0, 3).join(', ')} e mais ${parts.length - 3}` : parts.join(', ') }
}

/* ---------- na tela da igreja ---------- */

export interface Report { id: string, at: string, details?: ReportDetails | null }
/** `change` muda a ficha; `same` diz o que ela já diz; `read` só quem administra pode resolver. */
export type ReportState = 'change' | 'same' | 'read'
export interface ReportPart extends Report { changes: Change[], notes: string[], open: Section[], state: ReportState }

/** O que cada aviso muda sozinho, para dizer ao lado dele. */
export function partsOf(from: ChurchForm, reports: Report[], country: PanelCountry | null, names?: Names): ReportPart[] {
  return reports.map((report) => {
    const { form, notes, open, understood, twin, seek } = suggest(from, report.details, country)
    const changes = changesOf(from, form, names)
    return { ...report, changes, notes, open, state: changes.length || twin || seek ? 'change' : understood && !notes.length ? 'same' : 'read' }
  })
}

/** Todos os avisos escolhidos numa ficha só, do mais antigo ao mais novo: onde discordam, vale o último. */
export function combine(from: ChurchForm, parts: ReportPart[], country: PanelCountry | null): Suggestion {
  const together: Suggestion = { form: structuredClone(from), notes: [], open: [], understood: false }
  const said = new Map<string, { label: string, answers: Set<string> }>()
  for (const part of parts) {
    const next = suggest(together.form, part.details, country)
    together.form = next.form
    together.twin ??= next.twin
    together.seek ||= next.seek
    together.understood ||= next.understood
    for (const note of next.notes) if (!together.notes.includes(note)) together.notes.push(note)
    together.open = [...new Set([...together.open, ...next.open])]
    for (const { key, label, after } of part.changes) {
      // Horários somam; os outros campos têm uma resposta só.
      if (key === 'services') continue
      const known = said.get(key) ?? { label, answers: new Set<string>() }
      known.answers.add(after)
      said.set(key, known)
    }
  }
  for (const { label, answers } of said.values()) {
    if (answers.size > 1) together.notes.push(`Respostas diferentes em ${label}: ${[...answers].map((answer) => `“${answer || 'vazio'}”`).join(' e ')}. Usei a mais nova.`)
  }
  return together
}
