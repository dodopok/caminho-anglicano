import { describe, expect, it } from 'vitest'
import { briefPayload, packCountry, unpackCountry } from '../lib/brief'
import type { Church, CountryPayload } from '../lib/types'

const church = (number: number, extra: Partial<Church> = {}): Church => ({
  number,
  slug: `st-mary-${number}`,
  name: 'St Mary',
  city: 'York',
  lat: 53.95,
  lng: -1.08,
  organization: 'cofe',
  services: [{ day: 0, time: '10:00', label: 'Holy Communion' }],
  ...extra,
})

const country = (churches: Church[]): CountryPayload => ({
  country: { code: 'ENG', slug: 'inglaterra', slugEn: 'england', names: { pt: 'Inglaterra', en: 'England' }, coverage: 3 },
  regions: [],
  organizations: [],
  dioceses: [],
  books: [],
  churches,
})

describe('país grande na rede', () => {
  const churches = [
    church(1, { diocese: 'cofe-york', features: { access: true }, postalCode: 'YO1 7HH' }),
    church(2, { services: undefined, city: undefined, closed: true }),
    church(3, {
      services: [
        { day: 0, time: '10:00', label: 'Holy Communion' },
        { day: 3, time: '09:30', weeks: [1, 3] },
      ],
    }),
  ]

  it('chega igual ao que saiu', () => {
    const sent = JSON.parse(JSON.stringify(packCountry(country(churches))))
    expect(unpackCountry(sent)).toEqual(JSON.parse(JSON.stringify(country(churches))))
  })

  it('monta de novo o endereço que sai do nome', () => {
    const named = [
      church(1, { slug: 'st-mary' }),
      church(2, { slug: 'st-marys-york', name: 'St Mary’s' }),
      church(3, { slug: 'st-mary-york-n', region: 'N' }),
      church(4, { slug: 'antiga' }),
    ]
    const sent = packCountry(country(named))
    expect(sent.packed.churches.map(([own]) => own[0])).toEqual([0, 1, 2, 'antiga'])
    expect(unpackCountry(sent).churches.map(({ slug }) => slug)).toEqual(['st-mary', 'st-marys-york', 'st-mary-york-n', 'antiga'])
  })

  it('leva uma vez só o que se repete', () => {
    const { pool } = packCountry(country(churches)).packed
    expect(pool.filter((value) => value === 'York')).toHaveLength(1)
  })

  it('cabe na resposta da Vercel com vinte mil igrejas', () => {
    const many = briefPayload(
      country(Array.from({ length: 20_000 }, (_, at) => church(at, { diocese: `cofe-${at % 42}`, city: `Town ${at % 6000}`, postalCode: 'YO1 7HH' }))),
    )
    expect(JSON.stringify(packCountry(many)).length).toBeLessThan(4_000_000)
  })

  it('aceita um país pequeno, que vem inteiro', () => {
    expect(unpackCountry(country(churches)).churches).toHaveLength(3)
  })
})
