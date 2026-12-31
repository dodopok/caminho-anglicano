import { describe, expect, it } from 'vitest'
import { addPresence, MAX_LISTED, presenceOf, severalCountries, worldTotal, type PresenceIndex } from '../lib/abroad'
import { createDirectory } from '../lib/directory'
import { buildPage } from '../lib/page'
import { seoFor } from '../lib/seo'
import type { Church, CountryPayload } from '../lib/types'
import { brazil, church, countries } from './fixtures'

const province = { slug: 'jem', names: { pt: 'Jerusalém', en: 'Jerusalem' }, answers: {} }
const country = (code: string, name: string, churches: Church[]): CountryPayload => ({
  ...brazil,
  country: { code, slug: name.toLowerCase(), slugEn: name.toLowerCase(), names: { pt: name, en: name }, coverage: 3 },
  regions: [],
  organizations: [province, { slug: 'independente', names: { pt: 'Independente', en: 'Independent' }, independent: true, answers: {} }],
  churches,
})
const own = (slug: string, over: Partial<Church> = {}) => church({ slug, name: slug, region: undefined, organization: 'jem', ...over })

const lebanon = country('LB', 'Lebanon', [own('beirut', { city: 'Beirut' })])
const israel = country('IL', 'Israel', [
  own('nazareth', { city: 'Nazareth' }),
  own('acre', { city: 'Acre' }),
  own('closed', { closed: true }),
  own('alone', { organization: 'independente' }),
])
const index: PresenceIndex = {}
for (const payload of [lebanon, israel, brazil]) addPresence(index, payload)
const kept = severalCountries(index)

describe('uma jurisdição em todos os países', () => {
  it('junta as igrejas abertas de cada país, por cidade', () => {
    expect(presenceOf(kept, 'jem').map(({ code, total, churches }) => [code, total, churches?.map(({ slug }) => slug)])).toEqual([
      ['LB', 1, ['beirut']],
      ['IL', 2, ['acre', 'nazareth']],
    ])
  })

  it('deixa de fora quem está num país só, as independentes e o que não existe', () => {
    expect(Object.keys(kept)).toEqual(['jem'])
    expect(presenceOf(kept, 'constructor')).toEqual([])
    expect(presenceOf(null, 'jem')).toEqual([])
  })

  it('com igrejas demais, leva só quantas são', () => {
    const large: PresenceIndex = {}
    addPresence(
      large,
      country(
        'US',
        'United States',
        Array.from({ length: MAX_LISTED + 1 }, (_, at) => own(`st-${at}`)),
      ),
    )
    expect(large.jem![0]!.total).toBe(MAX_LISTED + 1)
    expect(large.jem![0]!.churches).toBeUndefined()
  })

  it('soma as do país da página às dos outros', () => {
    expect(worldTotal(kept.jem!, 'LB', 1)).toEqual({ churches: 3, countries: 2 })
    // País da jurisdição em que ainda não há igreja listada.
    expect(worldTotal(kept.jem!, 'YE', 0)).toEqual({ churches: 3, countries: 2 })
    expect(worldTotal([], 'LB', 1)).toBeNull()
  })

  it('a descrição da página diz o total', () => {
    const page = { ...buildPage({ view: 'organization', slug: 'jem' }, { payload: lebanon, countries, lang: 'en' })!, presence: kept.jem }
    const { description } = seoFor(page, { directory: createDirectory(page.payload, 'en', page.totals), lang: 'en', origin: 'https://en.test' })
    expect(description).toContain('3 churches in 2 countries. ')
    const spanish = seoFor(page, { directory: createDirectory(page.payload, 'es', page.totals), lang: 'es', origin: 'https://es.test' })
    expect(spanish.description).toContain('3 iglesias en 2 países.')
  })
})
