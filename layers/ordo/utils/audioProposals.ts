import type {
  AudioGeneratingProvider,
  AudioGeneratingResponse,
  AudioProposal,
  AudioProposalItem,
  AudioProposalsResponse,
  SlotPriority
} from '../types/audioProposals'
import { audioLanguageName, healthPercent, type HealthTone } from './audioHealth'
import { clock, compact, number, plural } from './audio'

/**
 * The proposals cards and "Gerando agora", written out from the API's
 * figures. Pure functions, so the components only draw.
 */

const dayMonth = (value?: string | null) => {
  if (!value) return ''
  const [, month, day] = value.slice(0, 10).split('-')
  return `${day}/${month}`
}

/** "~6 min", "~1 h 20 min". */
export const durationText = (seconds?: number | null) => {
  if (!seconds || seconds <= 0) return '—'
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `~${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `~${hours} h ${rest} min` : `~${hours} h`
}

const STATUS: Record<AudioProposal['status'], { label: string; tone: HealthTone }> = {
  pending: { label: 'aguardando aprovação', tone: 'ok' },
  waiting_credit: { label: 'aguardando crédito', tone: 'warn' },
  approved: { label: 'aprovada', tone: 'ok' },
  dismissed: { label: 'dispensada', tone: 'quiet' },
  expired: { label: 'vencida', tone: 'quiet' }
}

export interface ProposalItemRow {
  key: string
  title: string
  span: string
  characters: string
  readers: string
  included: boolean
  waiting: boolean
  note: string | null
}

export interface ProposalFigure {
  label: string
  value: string
  unit?: string
}

export interface ProposalCard {
  id: number
  open: boolean
  title: string
  eyebrow: string
  status: { label: string; tone: HealthTone }
  figures: ProposalFigure[]
  items: ProposalItemRow[]
  waiting: string | null
  approve: string | null
  decided: string | null
  margin: number
}

const itemRow = (item: AudioProposalItem): ProposalItemRow => ({
  key: item.key,
  title: `${item.prayer_book_name || item.prayer_book_code} · ${item.bible_version.toUpperCase()}`,
  span: `${dayMonth(item.start_date)} a ${dayMonth(item.end_date)} · ${item.bucket === 'later' ? 'dias 15 a 28' : 'próximos 14 dias'}`,
  characters: `${compact(item.characters)} car.`,
  readers: plural(item.readers, 'leitor', 'leitores'),
  included: item.included !== false,
  waiting: item.included !== false && !item.fits,
  note: item.included === false
    ? 'fora desta proposta'
    : item.too_big
      ? 'maior que uma geração'
      : item.fits ? null : 'aguardando crédito'
})

const figures = (proposal: AudioProposal): ProposalFigure[] => {
  const totals = proposal.totals
  const list: ProposalFigure[] = [{ label: 'Caracteres', value: compact(totals.characters), unit: `teto ${compact(totals.character_budget)}` }]
  if (totals.credits !== null && totals.credits !== undefined) {
    list.push({ label: 'Créditos', value: `≈ ${compact(totals.credits)}` })
    list.push({ label: 'Do saldo', value: totals.balance_share === null || totals.balance_share === undefined ? '—' : healthPercent(totals.balance_share) })
  } else {
    list.push({ label: 'Custo', value: totals.usd ? `US$ ${totals.usd.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}` : 'grátis' })
  }
  list.push({ label: 'Tempo', value: durationText(totals.estimated_seconds) })
  list.push({ label: 'Leitores', value: number(totals.readers), unit: 'em 7 dias' })
  return list
}

const decidedText = (proposal: AudioProposal) => {
  if (proposal.status === 'approved') {
    return `Aprovada${proposal.approved_at ? ` em ${dayMonth(proposal.approved_at)} às ${clock(proposal.approved_at)}` : ''} · ${plural(proposal.operation_ids.length, 'geração', 'gerações')}`
  }
  if (proposal.status === 'dismissed') return `Dispensada${proposal.dismissed_at ? ` em ${dayMonth(proposal.dismissed_at)}` : ''}`
  if (proposal.status === 'expired') return 'Vencida sem decisão'
  return null
}

export const proposalCard = (proposal: AudioProposal): ProposalCard => {
  const open = proposal.status === 'pending' || proposal.status === 'waiting_credit'
  return {
    id: proposal.id,
    open,
    title: audioLanguageName(proposal.language),
    eyebrow: `Semana de ${dayMonth(proposal.week_start)} · ${proposal.provider_name || proposal.provider}`,
    status: STATUS[proposal.status] || STATUS.pending,
    figures: figures(proposal),
    items: proposal.items.map(itemRow),
    waiting: proposal.waiting.items
      ? `${plural(proposal.waiting.items, 'trecho', 'trechos')} (${compact(proposal.waiting.characters)} car.) aguardando crédito`
      : null,
    approve: open && proposal.totals.items
      ? `Aprovar ${plural(proposal.totals.items, 'geração', 'gerações')}`
      : null,
    decided: decidedText(proposal),
    margin: proposal.margin
  }
}

/** Open proposals first, then the decided ones of the last weeks (at most `limit`). */
export const proposalCards = (response: AudioProposalsResponse | null, limit = 3) => {
  if (!response) return { open: [], decided: [] }
  const cards = response.proposals.map(proposalCard)
  return { open: cards.filter(card => card.open), decided: cards.filter(card => !card.open).slice(0, limit) }
}

// --- Gerando agora --------------------------------------------------------------

const PRIORITY_WORDS: Record<SlotPriority, string> = { today: 'hoje/amanhã', week: '7 dias', month: '28 dias', catalog: 'catálogo' }

export interface GeneratingRow {
  key: string
  name: string
  slots: { share: number; text: string } | null
  waiting: string
  breaker: { label: string; tone: HealthTone }
  stale: boolean
  operations: Array<{ key: number; title: string; progress: number | null; detail: string }>
}

const breakerOf = (row: AudioGeneratingProvider) => {
  const breaker = row.breaker
  if (!breaker) return { label: 'sem sinal do worker', tone: 'quiet' as HealthTone }
  if (breaker.state === 'open') {
    return { label: `pausado${breaker.resumes_in ? ` · volta em ${durationText(breaker.resumes_in).replace('~', '')}` : ''}`, tone: 'danger' as HealthTone }
  }
  if (breaker.state === 'probing') return { label: 'testando o provedor', tone: 'warn' as HealthTone }
  return { label: 'respondendo', tone: 'ok' as HealthTone }
}

const waitingText = (row: AudioGeneratingProvider) => {
  const parts = Object.entries(row.waiting || {})
    .filter(([, count]) => count > 0)
    .map(([priority, count]) => `${number(count)} ${PRIORITY_WORDS[priority as SlotPriority] || priority}`)
  const queue = row.queued ? `${plural(row.queued, 'geração', 'gerações')} na fila` : 'nenhuma geração na fila'
  return parts.length ? `${queue} · pedidos esperando: ${parts.join(', ')}` : queue
}

type BookName = (code?: string | null) => string | null | undefined

const operationLine = (operation: AudioGeneratingProvider['operations'][number], bookName: BookName) => {
  const progress = operation.total_items
    ? operation.processed_items / operation.total_items
    : operation.character_budget ? operation.generated_characters / operation.character_budget : null
  const parts = [`${compact(operation.generated_characters)} car.`]
  if (operation.characters_per_minute) parts.push(`${compact(operation.characters_per_minute)} car./min`)
  if (operation.status === 'queued') parts.push('na fila')
  else if (operation.eta_at) parts.push(`termina ~${clock(operation.eta_at)}`)
  return {
    key: operation.id,
    title: `#${operation.id} · ${operation.prayer_book_code ? bookName(operation.prayer_book_code) || operation.prayer_book_code : 'clipe'} · ${operation.kind === 'generate_catalog' ? 'catálogo' : operation.kind === 'regenerate_clip' ? 'regravação' : 'período'}`,
    progress: progress === null ? null : Math.min(Math.max(progress, 0), 1),
    detail: parts.join(' · ')
  }
}

export const generatingRows = (response: AudioGeneratingResponse | null, bookName: BookName = code => code): GeneratingRow[] =>
  (response?.providers || []).map(row => ({
    key: row.provider,
    name: row.provider_name || row.provider,
    slots: row.slots
      ? { share: row.slots.size ? row.slots.in_use / row.slots.size : 0, text: `${row.slots.in_use} de ${row.slots.size} pedidos em uso` }
      : null,
    waiting: waitingText(row),
    breaker: breakerOf(row),
    stale: row.stale,
    operations: row.operations.map(operation => operationLine(operation, bookName))
  }))

export const generatingActive = (response: AudioGeneratingResponse | null) =>
  (response?.providers || []).some(row => row.operations.length > 0)
