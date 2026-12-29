import { describe, expect, it } from 'vitest'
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
