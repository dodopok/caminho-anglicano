import { describe, expect, it } from 'vitest'
import { openCountry, patchCountry, shardOf, splitCountry, storeCountry } from '../lib/dataset'
import { buildPage, completePage } from '../lib/page'
import { citySlug, type DirectoryRoute } from '../lib/routes'
import type { Church, CountryPayload } from '../lib/types'
import { brazil, countries } from './fixtures'

const REGIONS = ['Kent', 'North Yorkshire', 'London', 'Devon']
const church = (number: number, over: Partial<Church> = {}): Church => {
  const region = REGIONS[number % REGIONS.length]!
  return {
    id: `id-${number}`,
    number,
    slug: `st-mary-${number}`,
    name: `St Mary ${number}`,
    city: `Town ${number % 60}`,
    region,
    address: `${number} Church Lane`,
    postalCode: 'YO1 7HH',
    lat: 50 + (number % 97) / 20,
    lng: -3 + (number % 89) / 30,
    organization: number % 9 ? 'cofe' : 'fiec',
    diocese: `cofe-${number % 5}`,
    clergy: ['The Revd Jane Doe'],
    links: { website: `https://example.org/${number}` },
    sources: [`https://example.org/fonte/${number}`],
    checkedAt: '2026-12-29',
    services: number % 3 ? [{ day: 0, time: '10:00', label: 'Holy Communion' }] : [],
    ...over,
  }
}

const england = (churches: Church[]): CountryPayload => ({
  country: { code: 'ENG', slug: 'inglaterra', slugEn: 'england', names: { pt: 'Inglaterra', en: 'England' }, coverage: 3 },
  regions: REGIONS.map((code) => ({ code, names: { pt: code, en: code } })),
  organizations: ['cofe', 'fiec'].map((slug) => ({ slug, names: { pt: slug, en: slug }, answers: {} })),
  dioceses: [0, 1, 2, 3, 4].map((at) => ({ slug: `cofe-${at}`, organization: 'cofe', names: { pt: `Diocese ${at}`, en: `Diocese ${at}` }, lat: 51 + at, lng: -1 })),
  churches,
  books: [],
})

const large = england(Array.from({ length: 1800 }, (_, at) => church(at + 1)))
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value))

describe('país dividido em índice e partes', () => {
  it('o país pequeno fica inteiro num arquivo só', async () => {
    const { index, shards } = splitCountry(brazil)
    expect(index).toBe(brazil)
    expect(shards.size).toBe(0)
    const country = storeCountry(brazil)
    expect(country.payload.brief).toBeUndefined()
    expect(await country.complete(brazil.churches.slice(0, 2))).toEqual(brazil.churches.slice(0, 2))
  })

  it('o grande tem uma parte por condado, e o índice leva todas as igrejas resumidas', () => {
    const { index, shards } = splitCountry(large)
    expect([...shards.keys()].sort()).toEqual(['devon', 'kent', 'london', 'north-yorkshire'])
    expect([...shards.values()].reduce((total, part) => total + part.length, 0)).toBe(1800)
    expect(shards.get('north-yorkshire')!.every((entry) => entry.region === 'North Yorkshire')).toBe(true)
    const text = JSON.stringify(index)
    expect(text).not.toContain('Church Lane')
    expect(text).not.toContain('example.org')
    expect(text.length).toBeLessThan(JSON.stringify(large).length / 4)
  })

  it('igreja sem condado também tem parte', () => {
    expect(shardOf({})).toBe('_')
    expect(shardOf({ region: 'São Paulo' })).toBe('sao-paulo')
  })

  it('lê só a parte da igreja pedida, e a guarda para a vizinha', async () => {
    const { index, shards } = splitCountry(large)
    const read: string[] = []
    const country = openCountry(plain(index), async (shard) => (read.push(shard), shards.get(shard) ?? []))
    expect(country.payload.brief).toBe(true)
    expect(country.payload.churches[0]!.address).toBeUndefined()

    const listed = country.payload.churches.filter((entry) => entry.region === 'Kent').slice(0, 3)
    const whole = await country.complete(listed)
    expect(whole.map((entry) => entry.address)).toEqual(listed.map((entry) => `${entry.number} Church Lane`))
    await country.complete(listed.slice(0, 1))
    expect(read).toEqual(['kent'])
  })

  it('não junta na memória mais partes do que as últimas usadas', async () => {
    const many = england(Array.from({ length: 1800 }, (_, at) => church(at + 1, { region: `Shire ${at % 10}` })))
    const { index, shards } = splitCountry(many)
    const read: string[] = []
    const country = openCountry(index, async (shard) => (read.push(shard), shards.get(shard) ?? []))
    const one = (at: number) => country.complete([country.payload.churches.find((entry) => entry.region === `Shire ${at}`)!])
    for (let at = 0; at < 10; at++) await one(at)
    await one(9)
    expect(read).toHaveLength(10)
    await one(0)
    expect(read).toHaveLength(11)
  })

  it('se uma parte falha, a próxima página tenta de novo', async () => {
    const { index, shards } = splitCountry(large)
    let failing = true
    const country = openCountry(index, async (shard) => {
      if (failing) throw new Error('arquivo fora do ar')
      return shards.get(shard) ?? []
    })
    const listed = country.payload.churches.slice(0, 1)
    await expect(country.complete(listed)).rejects.toThrow()
    failing = false
    expect((await country.complete(listed))[0]!.address).toBeDefined()
  })

  it('a página montada pelo índice e pelas partes é igual à montada com o país inteiro', async () => {
    const country = storeCountry(large)
    const routes: DirectoryRoute[] = [
      { view: 'home' },
      { view: 'organizations' },
      { view: 'organization', slug: 'fiec' },
      { view: 'organization', slug: 'cofe' },
      { view: 'diocese', organization: 'cofe', slug: 'cofe-2' },
      { view: 'place', region: 'Kent' },
      { view: 'place', region: 'London', city: citySlug('Town 2') },
      ...[1, 2, 500, 1799].map((at): DirectoryRoute => ({ view: 'church', organization: 'cofe', slug: `st-mary-${at}` })),
    ]
    for (const lang of ['pt', 'en'] as const) {
      for (const route of routes) {
        const before = buildPage(route, { payload: large, countries, lang })
        const built = buildPage(route, { payload: country.payload, countries, lang })
        expect(built, JSON.stringify(route)).not.toBeNull()
        expect(plain(await completePage(built!, country.complete)), JSON.stringify(route)).toEqual(plain(before))
      }
    }
  })

  it('a página da igreja leva a ficha inteira dela, e das vizinhas só o cartão', async () => {
    const country = storeCountry(large)
    const built = buildPage({ view: 'church', organization: 'cofe', slug: 'st-mary-7' }, { payload: country.payload, countries, lang: 'en' })!
    const [main, ...near] = (await completePage(built, country.complete)).payload.churches
    expect(main).toMatchObject({ slug: 'st-mary-7', address: '7 Church Lane', sources: ['https://example.org/fonte/7'] })
    expect(near).toHaveLength(4)
    for (const entry of near) {
      expect(entry.address).toBeDefined()
      expect(entry.sources).toBeUndefined()
    }
  })
})

describe('o que mudou no banco depois do build', () => {
  const changes = (churches: Church[], gone: string[] = [], base = large) => ({ ...base, churches, gone })

  it('no país pequeno: igreja nova, corrigida e retirada', async () => {
    const [first, second] = brazil.churches
    const now = { ...brazil, regions: brazil.regions.slice(0, 1), churches: [{ ...second!, name: 'Corrigida' }, church(9, { id: 'nova', slug: 'nova' })], gone: [first!.id!] }
    const { payload } = patchCountry(storeCountry(brazil), null, now)
    expect(payload.churches.map(({ name }) => name)).toEqual([...brazil.churches.slice(2).map(({ name }) => name), 'Corrigida', 'St Mary 9'])
    expect(payload.regions).toHaveLength(1)
    expect(payload).not.toHaveProperty('gone')
  })

  it('no país grande: troca só as que mudaram, sem ler as outras partes', async () => {
    const { index, shards } = splitCountry(large)
    const read: string[] = []
    const base = openCountry(index, async (shard) => (read.push(shard), shards.get(shard) ?? []))
    const ids = large.churches.map(({ id }) => id!)
    const renamed = church(4, { slug: 'st-mary-the-virgin', name: 'St Mary the Virgin', address: '4 New Road' })
    const added = church(5000, { region: 'Kent' })
    const country = patchCountry(base, ids, changes([renamed, added], ['id-8']))

    const slugs = country.payload.churches.map(({ slug }) => slug)
    expect(slugs).toHaveLength(1800)
    expect(slugs).not.toContain('st-mary-4')
    expect(slugs).not.toContain('st-mary-8')
    expect(slugs).toContain('st-mary-the-virgin')
    expect(country.payload.brief).toBe(true)
    expect(country.payload.churches.at(-1)!.address).toBeUndefined()
    expect(read).toEqual([])

    const listed = ['st-mary-12', 'st-mary-the-virgin', 'st-mary-5000', 'st-mary-16'].map((slug) => country.payload.churches.find((entry) => entry.slug === slug)!)
    const whole = await country.complete(listed)
    expect(whole.map(({ address }) => address)).toEqual(['12 Church Lane', '4 New Road', '5000 Church Lane', '16 Church Lane'])
    expect(read).toEqual([shardOf(listed[0]!)])
  })

  it('o que vai para o aparelho já traz a mudança', () => {
    const country = patchCountry(storeCountry(large), large.churches.map(({ id }) => id!), changes([church(4, { name: 'Outro nome' })]))
    const sent = JSON.stringify(country.wire())
    expect(sent).toContain('Outro nome')
    expect(sent).not.toContain('Church Lane')
  })
})
