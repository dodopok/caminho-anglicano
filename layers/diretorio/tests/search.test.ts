import { describe, expect, it } from 'vitest'
import { emptyFilters, filtersFromQuery, filtersToQuery, search, similarCities, understand } from '../lib/search'
import { cities, directory } from './fixtures'

const context = { directory, cities, lang: 'pt' as const }
const wednesday = { day: 3, hour: 9 }
const slugs = (typed: string) => search(understand(typed, context, wednesday), directory).map(({ item }) => item.slug)

describe('busca em uma frase só', () => {
  it('entende dia, período e cidade', () => {
    const filters = understand('culto domingo de manhã no Recife', context, wednesday)
    expect(filters).toMatchObject({ days: [0], period: 'morning', text: '' })
    expect(filters.place?.name).toBe('Recife')
  })

  it('entende "hoje" pelo dia do país', () => {
    expect(understand('culto hoje', context, wednesday).days).toEqual([3])
  })

  it('entende jurisdição, idioma e tradição', () => {
    expect(understand('IEAB', context).organization).toBe('ieab')
    expect(understand('igreja em inglês', context).english).toBe(true)
    expect(understand('anglocatólica', context).tradition).toBe('anglo-catholic')
  })

  it('entende CEP pela igreja de número mais próximo', () => {
    expect(understand('50050-000', context).place).toMatchObject({ postalCode: true, region: 'PE' })
  })

  it('separa o nome da igreja do lugar', () => {
    expect(understand('catedral recife', context)).toMatchObject({ text: 'catedral', place: { name: 'Recife' } })
    expect(slugs('catedral recife')).toEqual(['catedral-da-trindade-recife'])
  })

  it('ordena do mais perto para o mais longe', () => {
    expect(slugs('Olinda').at(-1)).toBe('sao-paulo-apostolo')
  })

  it('perdoa erro de digitação', () => {
    expect(similarCities(cities, 'recfie').map((city) => city.name)).toContain('Recife')
  })
})

describe('filtros no endereço', () => {
  it('voltam iguais', () => {
    const filters = emptyFilters({
      days: [0, 6],
      period: 'evening',
      organization: 'iab',
      tradition: 'evangelical',
      women: 'yes',
      marriage: 'man-woman',
      english: true,
      withTimes: true,
      region: 'PE',
    })
    expect(filtersFromQuery(filtersToQuery(filters, 'pt'), context)).toEqual(filters)
  })

  it('ignoram o que não existe', () => {
    expect(filtersFromQuery({ org: 'nada', day: '9', tradition: 'x', region: 'ZZ', at: 'abc' }, context)).toEqual(emptyFilters())
  })
})
