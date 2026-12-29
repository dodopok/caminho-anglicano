import { describe, expect, it } from 'vitest'
import { aboutPlace } from '../lib/about'
import { briefPayload, gridPoints, packCountry, unpackCountry } from '../lib/brief'
import { createDirectory } from '../lib/directory'
import { newQuiz, otherLanguage, recommend } from '../lib/quiz'
import { citiesFrom, emptyFilters, search, understand } from '../lib/search'
import { itemJsonLd } from '../lib/seo'
import { church, unitedStates } from './fixtures'

/** No norte da Argentina a diocese publica o nome e o departamento de cada igreja, e nada mais. */
const churches = [
  ...['Alazán', 'Belén', 'Km 30'].map((name, index) =>
    church({ id: `r${index}`, slug: `r${index}`, name, city: 'Ramón Lista', region: 'Formosa', lat: -23.15, lng: -62.02, unplaced: true, listedIn: 2021 }),
  ),
  church({ id: 'y', slug: 'yema', name: 'Cristo El Salvador', city: 'Laguna Yema', region: 'Formosa', lat: -24.253, lng: -61.244 }),
]
const payload = { ...unitedStates, country: { ...unitedStates.country, code: 'AR', coverage: 3 as const }, churches }
const directory = createDirectory(payload, 'pt')

describe('igreja de que só se conhece a região', () => {
  it('entra na lista sem distância, depois das que têm endereço', () => {
    const near = search(emptyFilters({ place: { name: 'Ramón Lista', region: 'Formosa', lat: -23.15, lng: -62.02 } }), directory)
    expect(near.map(({ item, distance }) => [item.slug, distance === null])).toEqual([
      ['yema', false],
      ['r0', true],
      ['r1', true],
      ['r2', true],
    ])
    expect(search(emptyFilters(), directory)[0]!.item.slug).toBe('yema')
  })

  it('cidade sem igreja dentro da província de mesmo nome: vale a província', () => {
    const there = createDirectory({ ...payload, regions: [{ code: 'Formosa', names: { pt: 'Formosa', en: 'Formosa' } }] }, 'pt')
    const cities = citiesFrom([['Formosa', 'Formosa', -26.18, -58.18]], there)
    expect(understand('Formosa', { directory: there, cities, lang: 'pt' })).toMatchObject({ region: 'Formosa', place: null })
  })

  it('não vira ponto no mapa nem posição para os buscadores', () => {
    expect(gridPoints(churches)).toHaveLength(1)
    const rural = directory.items.find((item) => item.slug === 'r0')!
    expect(itemJsonLd(rural, { directory, lang: 'pt', origin: '' })).not.toHaveProperty('geo')
  })

  it('segue marcada quando o país viaja resumido', () => {
    const sent = unpackCountry(JSON.parse(JSON.stringify(packCountry(briefPayload(payload)))))
    expect(sent.churches.map((entry) => Boolean(entry.unplaced))).toEqual([true, true, true, false])
  })

  it('o quiz só a indica a quem está na mesma região', () => {
    const suggested = (region: string, lat: number, lng: number) =>
      recommend(directory, { ...newQuiz(), place: { name: 'x', region, lat, lng }, done: true }).suggestions.map(({ item }) => item.slug)
    expect(suggested('Formosa', -23.15, -62.02).some((slug) => slug.startsWith('r'))).toBe(true)
    expect(suggested('CABA', -34.6, -58.4).filter((slug) => slug.startsWith('r'))).toEqual([])
  })

  it('o texto fala em localidades, e não em cidades', () => {
    expect(aboutPlace({ region: 'Formosa' }, directory, 'pt').lead).toContain('em 2 localidades')
  })

  it('onde se fala espanhol, o outro idioma procurado é o inglês', () => {
    expect(otherLanguage({ country: payload.country, lang: 'pt' })).toBe('en')
  })
})
