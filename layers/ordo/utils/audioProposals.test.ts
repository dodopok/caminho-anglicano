import { describe, expect, it } from 'vitest'
import { durationText, generatingActive, generatingRows, proposalCard, proposalCards } from './audioProposals'
import type { AudioGeneratingResponse, AudioProposal, AudioProposalItem } from '../types/audioProposals'

process.env.TZ = 'America/Sao_Paulo'

const item = (overrides: Partial<AudioProposalItem> = {}): AudioProposalItem => ({
  key: 'loc_2027:nvi:2026-11-26:7', prayer_book_code: 'loc_2027', prayer_book_name: 'LOC 2027', bible_version: 'nvi',
  start_date: '2026-11-26', end_date: '2026-12-02', days: 7, bucket: 'near', characters: 21_400, readers: 38, score: 3.5,
  character_budget: 23_540, fits: true, included: true, ...overrides
})

const proposal = (overrides: Partial<AudioProposal> = {}): AudioProposal => ({
  id: 31, status: 'pending', language: 'pt', provider: 'elevenlabs', provider_name: 'ElevenLabs', week_start: '2026-11-23',
  margin: 0.1, operation_ids: [],
  totals: { items: 1, characters: 21_400, character_budget: 23_540, credits: 9416, usd: null, balance_share: 0.2554, estimated_seconds: 214, readers: 38 },
  waiting: { items: 1, characters: 34_100 },
  items: [item(), item({ key: 'later', start_date: '2026-12-10', end_date: '2026-12-23', bucket: 'later', characters: 34_100, fits: false })],
  ...overrides
})

describe('proposalCard', () => {
  it('writes what approving buys: characters, credits, share of the balance, time and readers', () => {
    const card = proposalCard(proposal())

    expect(card.title).toBe('Português')
    expect(card.eyebrow).toBe('Semana de 23/11 · ElevenLabs')
    expect(card.status).toEqual({ label: 'aguardando aprovação', tone: 'ok' })
    expect(card.figures.map(figure => `${figure.label}: ${figure.value}`)).toEqual([
      'Caracteres: 21 mil', 'Créditos: ≈ 9.416', 'Do saldo: 26%', 'Tempo: ~4 min', 'Leitores: 38'
    ])
    expect(card.approve).toBe('Aprovar 1 geração')
    expect(card.items[0]).toMatchObject({ title: 'LOC 2027 · NVI', span: '26/11 a 02/12 · próximos 14 dias', waiting: false, note: null })
    expect(card.items[1]).toMatchObject({ span: '10/12 a 23/12 · dias 15 a 28', waiting: true, note: 'aguardando crédito' })
    expect(card.waiting).toBe('1 trecho (34 mil car.) aguardando crédito')
  })

  it('says a free provider costs nothing and marks what the owner left out', () => {
    const card = proposalCard(proposal({
      language: 'en', provider: 'fish', provider_name: 'Fish Audio',
      totals: { items: 1, characters: 82_300, character_budget: 90_530, credits: null, usd: 0, balance_share: null, estimated_seconds: 686, readers: 21 },
      items: [item({ included: false })]
    }))

    expect(card.figures.find(figure => figure.label === 'Custo')?.value).toBe('grátis')
    expect(card.items[0].note).toBe('fora desta proposta')
  })

  it('offers no approval when nothing fits, and lists decided proposals apart', () => {
    const waiting = proposal({ status: 'waiting_credit', totals: { ...proposal().totals, items: 0 } })
    const approved = proposal({ id: 30, status: 'approved', approved_at: '2026-11-20T10:00:00-03:00', operation_ids: [1, 2] })

    expect(proposalCard(waiting).approve).toBeNull()
    expect(proposalCard(waiting).status.label).toBe('aguardando crédito')
    const cards = proposalCards({ proposals: [waiting, approved], budgets: [], needs_code: [] })
    expect(cards.open.map(card => card.id)).toEqual([31])
    expect(cards.decided[0].decided).toBe('Aprovada em 20/11 às 10:00 · 2 gerações')
  })
})

describe('Gerando agora', () => {
  const response: AudioGeneratingResponse = {
    checked_at: '2026-11-26T15:10:00-03:00',
    providers: [{
      provider: 'fish', provider_name: 'Fish Audio', slots: { size: 5, in_use: 5 }, waiting: { today: 1, week: 0, month: 0, catalog: 4 },
      breaker: { state: 'open', failures: 5, resumes_in: 90, paused_seconds: 240 }, stale: false, queued: 1,
      operations: [{ id: 1858, kind: 'generate_catalog', status: 'running', prayer_book_code: 'loc_1662_en', started_at: '2026-11-26T13:38:00-03:00',
        processed_items: 20_540, total_items: 48_900, generated_characters: 812_000, character_budget: null, characters_per_minute: 6900, eta_at: '2026-11-26T17:45:00-03:00' }]
    }]
  }

  it('says the slots in use, who waits, the breaker and when each generation ends', () => {
    const [row] = generatingRows(response, code => code === 'loc_1662_en' ? 'BCP 1662' : code)

    expect(row.slots).toEqual({ share: 1, text: '5 de 5 pedidos em uso' })
    expect(row.waiting).toBe('1 geração na fila · pedidos esperando: 1 hoje/amanhã, 4 catálogo')
    expect(row.breaker).toEqual({ label: 'pausado · volta em 2 min', tone: 'danger' })
    expect(row.operations[0]).toMatchObject({ title: '#1858 · BCP 1662 · catálogo', detail: '812 mil car. · 6.900 car./min · termina ~17:45' })
    expect(row.operations[0].progress).toBeCloseTo(0.42, 2)
    expect(generatingActive(response)).toBe(true)
  })

  it('writes durations the way an operator reads them', () => {
    expect(durationText(214)).toBe('~4 min')
    expect(durationText(4_800)).toBe('~1 h 20 min')
    expect(durationText(null)).toBe('—')
  })
})
