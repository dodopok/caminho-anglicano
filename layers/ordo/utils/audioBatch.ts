import { number, plural, providerName, usd } from './audio'
import type { AudioPrayerBook } from '../types/dashboard'
import type { AudioBatch, AudioBatchEstimate, AudioBatchEstimateBook, AudioBilling, AudioRun } from '../types/audio'

/**
 * Words for a generation of several books at once (Nova geração with more
 * than one book, and its batch in Execuções). Pure, like utils/audio.
 */

// ---------------------------------------------------------------------------
// Choosing the books

export const isLanguage = (book: Pick<AudioPrayerBook, 'language'>, prefix: string) =>
  (book.language || '').toLowerCase().startsWith(prefix)

/** Every book of a language, in the catalogue's order. */
export const booksInLanguage = (books: AudioPrayerBook[], prefix: string) =>
  books.filter(book => isLanguage(book, prefix)).map(book => book.code)

/**
 * The `count` most used books of a language, by the usage ranking (codes,
 * most used first). Books the ranking does not know come after, in the
 * catalogue's order, so the shortcut still picks something before the ranking
 * exists.
 */
export const mostUsed = (books: AudioPrayerBook[], ranking: string[], prefix: string, count: number) => {
  const codes = booksInLanguage(books, prefix)
  const position = (code: string) => {
    const index = ranking.indexOf(code)
    return index < 0 ? Number.MAX_SAFE_INTEGER : index
  }
  return [...codes].sort((a, b) => position(a) - position(b)).slice(0, count)
}

/** The list in the URL (`livros=loc_2015,loc_2027`), without repeats or blanks. */
export const parseCodes = (value?: string | null) => [...new Set((value || '').split(',').map(code => code.trim()).filter(Boolean))]

// ---------------------------------------------------------------------------
// Price

export const BILLING_LABELS: Record<AudioBilling, string> = {
  free: 'Gratuito',
  paid: 'Pago',
  unpriced: 'Sem preço'
}

export const billingTone = (billing?: AudioBilling | null) =>
  billing === 'paid' ? 'op-pill--warn' : billing === 'free' ? 'op-pill--ok' : 'op-pill--quiet'

/** What a book of the estimate costs, in words: "US$ 1,80", "grátis", "—". */
export const bookCostText = (book: AudioBatchEstimateBook) => {
  if (book.error) return '—'
  if (book.billing === 'free') return 'grátis'
  if (!book.estimated) return book.billing === 'paid' ? 'na simulação' : '—'
  if (!book.missing_characters) return 'nada falta'
  const value = book.cost?.usd ?? book.estimated_cost
  return value === null || value === undefined ? 'sem preço' : usd(value)
}

/** The paid part of an estimate: what the button and the confirmation say. */
export const paidTotal = (estimate: AudioBatchEstimate) =>
  estimate.totals.by_provider.filter(row => row.billing === 'paid').reduce((sum, row) => sum + (row.usd || 0), 0)

export const hasPaid = (estimate: AudioBatchEstimate) => estimate.books.some(book => !book.error && book.billing === 'paid')

/** "Fish Audio (gratuito): 3 livros" · "ElevenLabs (pago): 2 livros, ≈ US$ 1,80" */
export const providerLines = (estimate: AudioBatchEstimate) => estimate.totals.by_provider.map(row => {
  const name = row.provider_name || providerName(row.provider)
  const billing = row.billing ? ` (${BILLING_LABELS[row.billing].toLowerCase()})` : ''
  const books = plural(row.books, 'livro', 'livros')
  const counted = estimate.kind === 'generate_office' && row.billing === 'paid' && row.usd !== null ? `, ≈ ${usd(row.usd)}` : ''
  return `${name}${billing}: ${books}${counted}`
})

/** The question asked before anything is queued. */
export const confirmText = (estimate: AudioBatchEstimate, { dryRun = false } = {}) => {
  const runnable = estimate.books.filter(book => !book.error).length
  const head = dryRun
    ? `Simular ${plural(runnable, 'livro', 'livros')}, um depois do outro? A simulação não compra nada.`
    : `Gerar ${plural(runnable, 'livro', 'livros')}, um depois do outro?`
  const lines = providerLines(estimate).map(line => `• ${line}`)
  const paid = !dryRun && hasPaid(estimate)
    ? estimate.kind === 'generate_catalog'
      ? ['Os livros pagos compram o catálogo inteiro: simule antes se ainda não sabe o custo.']
      : [`Total pago estimado: ${usd(paidTotal(estimate))}.`]
    : []
  return [head, '', ...lines, ...(paid.length ? ['', ...paid] : [])].join('\n')
}

// ---------------------------------------------------------------------------
// A batch in Execuções

export const batchTitle = (batch: Pick<AudioBatch, 'kind' | 'books' | 'parameters'>) => {
  const books = plural(batch.books, 'livro', 'livros')
  if (batch.kind === 'generate_office') {
    const days = Number(batch.parameters?.days || 1)
    return `Ofícios de ${plural(days, 'dia', 'dias')} · ${books}`
  }
  return `${batch.parameters?.generate === false ? 'Simulação do livro inteiro' : 'Livro inteiro'} · ${books}`
}

/** "2 de 5 concluídos · 1 rodando · 2 na vez" */
export const batchProgress = (batch: Pick<AudioBatch, 'books' | 'counts'>) => {
  const counts = batch.counts || {}
  const parts = [`${number(counts.completed || 0)} de ${number(batch.books)} concluídos`]
  if (counts.running) parts.push(`${number(counts.running)} rodando`)
  if (counts.queued) parts.push(`${number(counts.queued)} na vez`)
  if (counts.failed) parts.push(plural(counts.failed, 'falhou', 'falharam'))
  if (counts.cancelled) parts.push(plural(counts.cancelled, 'cancelado', 'cancelados'))
  return parts.join(' · ')
}

export const BATCH_STATUS: Record<AudioBatch['status'], { label: string; tone: string }> = {
  queued: { label: 'Na fila', tone: 'op-pill--quiet' },
  running: { label: 'Rodando', tone: 'op-pill--info' },
  completed: { label: 'Concluído', tone: 'op-pill--ok' },
  failed: { label: 'Com erro', tone: 'op-pill--danger' },
  cancelled: { label: 'Cancelado', tone: 'op-pill--quiet' }
}

/** A book's place in its batch, for its row in the list: "Lote 12 · 2º de 5 · espera o anterior". */
export const batchNote = (run: AudioRun, size?: number | null) => {
  if (!run.batch) return null
  const position = run.batch.position ? `${run.batch.position}º${size ? ` de ${size}` : ''}` : ''
  return [`Lote ${run.batch.id}`, position, run.waiting_for_batch ? 'espera o anterior' : ''].filter(Boolean).join(' · ')
}
