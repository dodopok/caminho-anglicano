import { describe, expect, it } from 'vitest'
import { applyChanges, copyWhenSlow, pack, unpack, type Snapshot } from '../lib/snapshot'
import type { Church, CountryPayload } from '../lib/types'

const church = (id: string, name: string): Church => ({ id, slug: id, name, lat: 1, lng: 2, organization: 'tec' })
const country = (churches: Church[]): CountryPayload => ({
  country: { code: 'US', slug: 'estados-unidos', slugEn: 'us', names: { pt: 'Estados Unidos', en: 'United States' }, coverage: 3 },
  regions: [],
  organizations: [],
  dioceses: [],
  churches,
  books: [],
})
const after = <T>(ms: number, value: T) => new Promise<T>((done) => setTimeout(done, ms, value))

describe('cópia de um país', () => {
  it('volta igual depois de comprimida', () => {
    const snapshot: Snapshot = { version: 'abc', at: '2026-12-29T12:00:00.000Z', payload: country([church('sao-joao', 'São João')]) }
    expect(unpack(pack(snapshot))).toEqual(snapshot)
  })

  it('recebe só o que mudou no banco: igreja nova, corrigida e retirada', () => {
    const copy = country([church('a', 'Ana'), church('b', 'Bento'), church('c', 'Cristo')])
    const now = {
      ...country([church('b', 'São Bento'), church('d', 'Davi')]),
      regions: [{ code: 'NY', names: { pt: 'Nova York', en: 'New York' } }],
      gone: ['c'],
    }
    const result = applyChanges(copy, now)
    expect(result.churches.map(({ name }) => name)).toEqual(['Ana', 'São Bento', 'Davi'])
    expect(result.regions).toHaveLength(1)
    expect(result).not.toHaveProperty('gone')
  })
})

describe('banco lento', () => {
  it('no prazo, vale o banco', async () => {
    expect(await copyWhenSlow(50)(after(1, 'banco'), 'cópia', () => {})).toBe('banco')
  })

  it('fora do prazo, sai a cópia, e o que chega depois fica guardado', async () => {
    const orCopy = copyWhenSlow(60)
    const kept: string[] = []
    const keep = (value: string) => void kept.push(value)
    expect(await orCopy(after(90, 'banco'), 'cópia', keep)).toBe('cópia')
    // O banco está ocupado: o próximo pedido nem espera o prazo.
    const start = performance.now()
    expect(await orCopy(after(1000, 'outro'), 'cópia', keep)).toBe('cópia')
    expect(performance.now() - start).toBeLessThan(50)
    await after(60, null)
    expect(kept).toEqual(['banco'])
  })

  it('se o banco falhar, sai a cópia', async () => {
    expect(await copyWhenSlow(50)(Promise.reject(new Error('503')), 'cópia', () => {})).toBe('cópia')
  })
})
