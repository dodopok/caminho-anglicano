import { describe, expect, it } from 'vitest'
import { budgetCards, gapCauseLabel, gapRows, languageHealth, audioLanguageName, healthPercent, shareTone, gapSourceLabel } from './audioHealth'
import type { AudioReadinessResponse } from '../types/audio'
import type { AudioBudgetResponse, AudioHealthResponse } from '../types/audioHealth'

const readiness = (languages: AudioReadinessResponse['languages']): AudioReadinessResponse => ({
  days: 7, start_date: '2026-12-11', end_date: '2026-12-17', computed_at: '2026-12-11T00:52:00-03:00', books: [], languages
})

const day = (date: string, openings: number, complete: number) => ({ date, openings, complete, partial: 0, unavailable: openings - complete })

const health: AudioHealthResponse = {
  start_date: '2026-11-28', end_date: '2026-12-11', days: 14,
  languages: [
    { language: 'pt-BR', openings: 100, complete: 70, partial: 20, unavailable: 10, complete_share: 0.7, with_audio_share: 0.9,
      previous: { openings: 80, complete: 64, partial: 8, unavailable: 8, complete_share: 0.8, with_audio_share: 0.9 },
      series: [day('2026-12-10', 0, 0), day('2026-12-11', 50, 35), day('2026-12-12', 50, 40)],
      pairs: [{ prayer_book_code: 'loc_2027', name: 'LOC 2027', bible_version: 'nvt', openings: 60, complete: 30, partial: 20, unavailable: 10 }] }
  ],
  gaps: {
    groups: [
      { language: 'pt-BR', cause: 'escritura_nao_narrada', source: 'scripture:nvt', needs_code: false, openings: 1460, lines: 9000, characters: 104_000,
        books: [{ prayer_book_code: 'loc_2027', name: 'LOC 2027', openings: 1000 }, { prayer_book_code: 'a', name: 'A', openings: 1 }, { prayer_book_code: 'b', name: 'B', openings: 1 }, { prayer_book_code: 'c', name: 'C', openings: 1 }],
        offices: ['morning'], bible_versions: ['nvt'], first_day: '2026-11-28', last_day: '2026-12-11' },
      { language: 'en', cause: 'variante_fora_da_matriz', source: 'office_texts', needs_code: true, openings: 48, lines: 96, characters: 1300,
        books: [{ prayer_book_code: 'bas_1985_en', name: 'BAS 1985', openings: 48 }], offices: ['evening'], bible_versions: ['nrsv'], first_day: '2026-11-30', last_day: '2026-12-11' }
    ],
    total_groups: 2,
    rest: { openings: 0, lines: 0, characters: 0 }
  }
}

describe('audioHealth · tones and labels', () => {
  it('reads green from 98%, amber from 90%, red below, grey without a number', () => {
    expect([0.99, 0.98, 0.95, 0.5, null].map(shareTone)).toEqual(['ok', 'ok', 'warn', 'danger', 'quiet'])
  })

  it('writes shares, languages, causes and sources in Portuguese', () => {
    expect(healthPercent(0.781)).toBe('78%')
    expect(healthPercent(0.996)).toBe('99,6%')
    expect(healthPercent(null)).toBe('—')
    expect([audioLanguageName('pt-BR'), audioLanguageName('en-AU'), audioLanguageName('es'), audioLanguageName('sw')]).toEqual(['Português', 'Inglês', 'Espanhol', 'Suaíli'])
    expect(gapCauseLabel('variante_fora_da_matriz')).toBe('Variante fora da matriz (provável)')
    expect(audioLanguageName('zh-Hant')).toBe('Chinês')
    expect([gapSourceLabel('scripture:nvt'), gapSourceLabel('psalms:ieab_2015'), gapSourceLabel('office_lines')])
      .toEqual(['Bíblia NVT', 'Salmos · IEAB_2015', 'Falas compostas (anúncios, aleluias)'])
  })
})

describe('audioHealth · languageHealth', () => {
  it('joins the forecast of the next days with what readers met, weighted by readers', () => {
    const week = readiness([{ language: 'pt-BR', books: 2, offices: 84, playable_offices: 61, playable_percentage: 72.6, weighted_playable_share: 0.781, readers: 6010, readers_not_measured: 240 }])
    const month = readiness([{ language: 'pt-BR', books: 2, offices: 336, playable_offices: 188, playable_percentage: 56, weighted_playable_share: null, readers: 0, readers_not_measured: 0 }])

    const [row] = languageHealth(week, month, health)

    expect(row).toMatchObject({ language: 'pt-BR', label: 'Português', playable7: 0.781, tone: 'danger', complete: 0.7, withAudio: 0.9,
      openings: 100, readersNotMeasured: 240, counts: { complete: 70, partial: 20, unavailable: 10 } })
    expect(row.playable28).toBeCloseTo(188 / 336)
    expect(row.trend).toEqual([70, 80])
    expect(row.delta).toMatchObject({ direction: 'down', tone: 'bad' })
  })

  it('still draws a language with only one of the two sources, most opened first', () => {
    const rows = languageHealth(readiness([{ language: 'en', books: 3, offices: 98, playable_offices: 97, playable_percentage: 99, weighted_playable_share: 0.992, readers: 3830, readers_not_measured: 0 }]), null, health)

    expect(rows.map(row => row.language)).toEqual(['pt-BR', 'en'])
    expect(rows[0].playable7).toBeNull()
    expect(rows[1]).toMatchObject({ playable7: 0.992, tone: 'ok', complete: null, openings: 0, delta: null })
  })

  it('is empty when the API has neither yet', () => {
    expect(languageHealth(null, null, null)).toEqual([])
  })
})

describe('audioHealth · gaps and budget', () => {
  it('writes each group with at most three books', () => {
    expect(gapRows(health.gaps.groups)).toEqual([
      { key: 'pt-BR|escritura_nao_narrada|scripture:nvt', cause: 'Escritura não narrada', where: 'Bíblia NVT', language: 'Português', needsCode: false, openings: '1.460', characters: '104 mil', books: 'LOC 2027, A, B e mais 1' },
      { key: 'en|variante_fora_da_matriz|office_texts', cause: 'Variante fora da matriz (provável)', where: 'Textos do livro', language: 'Inglês', needsCode: true, openings: '48', characters: '1.300', books: 'BAS 1985' }
    ])
  })

  const budget: AudioBudgetResponse = {
    month: '2026-12', checked_at: '2026-12-11T12:00:00Z',
    providers: [
      { provider: 'elevenlabs', provider_name: 'ElevenLabs', languages: ['pt-BR'], billing: 'paid', month: { characters: 186_400, clips: 1310, regenerations: 22, usd: null },
        balance: { credits_used: 84_300, credits_limit: 121_167, credits_remaining: 36_867, characters_remaining: 83_788, resets_at: '2027-01-05T00:00:00Z' } },
      { provider: 'fish', provider_name: 'Fish Audio', languages: ['en', 'es'], billing: 'free', month: { characters: 2_430_000, clips: 1, regenerations: 0, usd: null }, free_until: '2026-12-31', free_days_left: 20 }
    ],
    caps: [{ language: 'pt', provider: 'elevenlabs', provider_name: 'ElevenLabs', monthly_characters: 250_000, operation_characters: 40_000, spent_characters: 186_400, remaining_characters: 63_600, used_share: 0.7456, enforced: false }]
  }

  it('heads ElevenLabs with the balance and its Portuguese cap, Fish with the free days left', () => {
    const [elevenlabs, fish] = budgetCards(budget)

    expect(elevenlabs).toMatchObject({ name: 'ElevenLabs', languages: 'Português', value: '37 mil', unit: 'créditos', tone: 'ok' })
    expect(elevenlabs.lines).toEqual(['≈ 84 mil caracteres de saldo · renova em 05/01', 'Este mês: 186 mil caracteres · 22 regravações'])
    expect(elevenlabs.cap).toEqual({ share: 0.7456, text: 'Teto do português: 186 mil de 250 mil caracteres no mês · até 40 mil por geração' })
    expect(fish).toMatchObject({ name: 'Fish Audio', languages: 'Inglês, Espanhol', value: '20', unit: 'dias grátis', tone: 'ok', cap: null })
    expect(fish.lines[0]).toBe('Grátis até 31/12')
  })

  it('marks a balance shorter than one generation, and a missing balance', () => {
    const short = { ...budget, providers: [{ ...budget.providers[0], balance: { ...budget.providers[0].balance!, characters_remaining: 12_000 } }] }
    expect(budgetCards(short)[0].tone).toBe('danger')

    const unread = { ...budget, providers: [{ ...budget.providers[0], balance: null, balance_error: 'ELEVENLABS_API_KEY_MISSING' }] }
    expect(budgetCards(unread)[0].lines[0]).toBe('Saldo indisponível agora')
    expect(budgetCards(null)).toEqual([])
  })
})
