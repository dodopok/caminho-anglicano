import { describe, expect, it } from 'vitest'
import { monogram } from '../lib/logos'
import { packSnapshot, unpackSnapshot, type Snapshot } from '../lib/snapshot'

describe('cópia de um país grande', () => {
  it('volta igual depois de comprimida', () => {
    const snapshot: Snapshot = {
      version: 'abc',
      drafts: true,
      payload: {
        country: { code: 'US', slug: 'estados-unidos', slugEn: 'us', names: { pt: 'Estados Unidos', en: 'United States' }, coverage: 3 },
        regions: [],
        organizations: [],
        dioceses: [],
        churches: [{ slug: 'sao-joao', name: 'São João', lat: 1, lng: 2, organization: 'tec' }],
        books: [],
      },
    }
    expect(unpackSnapshot(packSnapshot(snapshot))).toEqual(snapshot)
  })
})

describe('jurisdição sem logo', () => {
  it('mostra a sigla ou as iniciais', () => {
    expect(monogram({ acronym: 'IEAB', names: { pt: '', en: '' } })).toBe('IEAB')
    expect(monogram({ names: { pt: 'Igreja da Nigéria', en: 'Church of Nigeria' } })).toBe('CN')
    expect(monogram({ names: { pt: '', en: 'Church of South India and Church of North India' } })).toBe('CSIC')
  })
})
