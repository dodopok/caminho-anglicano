import { describe, expect, it } from 'vitest'
import { batchNote, batchProgress, confirmText, mostUsed, parseCodes } from './audioBatch'
import type { AudioBatchEstimate } from '../types/audio'

const books = [
  { id: '1', code: 'loc_2015', name: 'LOC 2015', language: 'pt-BR' },
  { id: '2', code: 'loc_2027', name: 'LOC 2027', language: 'pt-BR' },
  { id: '3', code: 'loc_2019_en', name: 'BCP 2019', language: 'en' },
  { id: '4', code: 'loc_1662_pt', name: 'LOC 1662', language: 'pt-PT' }
]

describe('audioBatch', () => {
  it('picks the most used books of a language by the ranking, then the catalogue order', () => {
    expect(mostUsed(books, ['loc_2019_en', 'loc_1662_pt', 'loc_2015'], 'pt', 2)).toEqual(['loc_1662_pt', 'loc_2015'])
    expect(mostUsed(books, [], 'pt', 2)).toEqual(['loc_2015', 'loc_2027'])
  })

  it('reads the books of the URL without repeats or blanks', () => {
    expect(parseCodes('loc_2015, loc_2027,,loc_2015')).toEqual(['loc_2015', 'loc_2027'])
    expect(parseCodes(undefined)).toEqual([])
  })

  it('says what is paid and what is free before ordering', () => {
    const estimate = {
      kind: 'generate_office',
      books: [
        { prayer_book_code: 'loc_2015', billing: 'paid', estimated: true },
        { prayer_book_code: 'loc_2019_en', billing: 'free', estimated: true }
      ],
      totals: { books: 2, estimated_books: 2, missing_characters: 10, usd: 2.5, by_provider: [
        { provider: 'elevenlabs', provider_name: 'ElevenLabs', billing: 'paid', books: 1, characters: 10, usd: 2.5 },
        { provider: 'fish', provider_name: 'Fish Audio', billing: 'free', books: 1, characters: 0, usd: null }
      ] }
    } as AudioBatchEstimate
    expect(confirmText(estimate)).toBe('Gerar 2 livros, um depois do outro?\n\n• ElevenLabs (pago): 1 livro, ≈ US$ 2,50\n• Fish Audio (gratuito): 1 livro\n\nTotal pago estimado: US$ 2,50.')
    expect(confirmText({ ...estimate, kind: 'generate_catalog' }, { dryRun: true })).toContain('A simulação não compra nada.')
    expect(confirmText({ ...estimate, kind: 'generate_catalog' })).toContain('simule antes')
  })

  it('tells where a batch and each of its books stand', () => {
    expect(batchProgress({ books: 5, counts: { completed: 2, running: 1, queued: 1, failed: 1 } })).toBe('2 de 5 concluídos · 1 rodando · 1 na vez · 1 falhou')
    expect(batchNote({ id: 1, kind: 'generate_catalog', status: 'queued', batch: { id: 7, position: 3 }, waiting_for_batch: true }, 5)).toBe('Lote 7 · 3º de 5 · espera o anterior')
    expect(batchNote({ id: 1, kind: 'generate_catalog', status: 'queued' })).toBeNull()
  })
})
