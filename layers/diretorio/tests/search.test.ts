import { describe, expect, it } from 'vitest'
import { createDirectory } from '../lib/directory'
import {
  countWithoutTimes,
  emptyFilters,
  exactName,
  filtersFromQuery,
  filtersToQuery,
  localWords,
  regionWord,
  search,
  similarCities,
  understand,
} from '../lib/search'
import { brazil, church, cities, directory, unitedStates } from './fixtures'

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

  it('entende o ZIP de cinco dígitos nos Estados Unidos', () => {
    const churches = [
      church({ id: 'z1', slug: 'longe', postalCode: '90012', region: 'CA' }),
      church({ id: 'z2', slug: 'perto', postalCode: '10025-1234', region: 'NY' }),
    ]
    const there = {
      directory: createDirectory({ ...unitedStates, country: { ...unitedStates.country, coverage: 3 }, churches }, 'en'),
      cities: [],
      lang: 'en' as const,
    }
    expect(understand('10027', there).place).toMatchObject({ name: 'ZIP 10027', postalCode: true, region: 'NY' })
  })

  it('entende o código postal do Canadá, inteiro ou só a primeira metade', () => {
    const churches = [
      church({ id: 'c1', slug: 'longe', postalCode: 'V6C 2B6', region: 'BC' }),
      church({ id: 'c2', slug: 'perto', postalCode: 'K1P 5Z7', region: 'ON' }),
    ]
    const country = { ...unitedStates.country, code: 'CA', names: { pt: 'Canadá', en: 'Canada' }, coverage: 3 as const }
    const there = { directory: createDirectory({ ...unitedStates, country, churches }, 'en'), cities: [], lang: 'en' as const }
    expect(understand('k1n 6n5', there).place).toMatchObject({ name: 'K1N 6N5', postalCode: true, region: 'ON' })
    expect(understand('V6B', there).place).toMatchObject({ name: 'V6B', region: 'BC' })
    expect(localWords('City, postcode or church name', there.directory, 'en')).toBe('City, postal code or church name')
  })

  it('chama de ilha o que nas Ilhas Virgens não é estado', () => {
    const there = { country: { ...unitedStates.country, code: 'VI' } }
    expect(regionWord('Churches by state', there, 'en')).toBe('Churches by island')
    expect(regionWord('Tap a state to open it', there, 'en')).toBe('Tap an island to open it')
    expect(regionWord('in the state of', there, 'en')).toBe('on the island of')
    expect(regionWord('Toque num estado para abrir', there, 'pt')).toBe('Toque numa ilha para abrir')
    expect(regionWord('no estado', { country: { ...there.country, code: 'CA' } }, 'pt')).toBe('na província')
    expect(regionWord('no estado', unitedStates, 'pt')).toBe('no estado')
  })

  it('acha "St. Mark\'s" por "saint marks", e a cidade pela metade', () => {
    const churches = [
      church({ id: 's1', slug: 'marks', name: 'St. Mark’s Episcopal Church', city: 'Albany', region: 'NY' }),
      church({ id: 's2', slug: 'trinity-ny', name: 'Trinity Church', city: 'New York', region: 'NY' }),
      church({ id: 's3', slug: 'trinity-tx', name: 'Trinity Church', city: 'Austin', region: 'TX' }),
    ]
    const there = createDirectory({ ...unitedStates, country: { ...unitedStates.country, coverage: 3 }, churches }, 'en')
    const found = (typed: string) => search(understand(typed, { directory: there, cities: [], lang: 'en' }), there).map(({ item }) => item.slug)
    expect(found('saint marks')).toEqual(['marks'])
    expect(found("St Mark's")).toEqual(['marks'])
    expect(found('trinity church new')).toEqual(['trinity-ny'])
  })

  it('separa o nome da igreja do lugar', () => {
    expect(understand('catedral recife', context)).toMatchObject({ text: 'catedral', place: { name: 'Recife' } })
    expect(slugs('catedral recife')).toEqual(['catedral-da-trindade-recife'])
  })

  it('ordena do mais perto para o mais longe', () => {
    expect(slugs('Olinda').at(-1)).toBe('sao-paulo-apostolo')
  })

  it('põe quem tem a palavra no nome antes de quem só tem no endereço', () => {
    const named = church({ id: 'c4', number: 4, slug: 'igreja-anglicana-porto', name: 'Igreja Anglicana Porto', city: 'São Paulo', region: 'SP' })
    const byAddress = [5, 6].map((number) =>
      church({ id: `c${number}`, number, slug: `n${number}`, name: 'Paróquia da Ressurreição', city: 'Porto Alegre', region: 'RS' }),
    )
    const larger = createDirectory({ ...brazil, churches: [...byAddress, named, ...brazil.churches] }, 'pt')
    expect(search(emptyFilters({ text: 'porto' }), larger)[0]!.item.slug).toBe('igreja-anglicana-porto')
    expect(exactName(' igreja anglicana PORTO', larger)?.slug).toBe('igreja-anglicana-porto')
    expect(exactName('Paróquia da Ressurreição', larger)).toBeUndefined()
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

describe('igrejas sem horário', () => {
  const recife = { lat: -8.05, lng: -34.88 }
  const there = createDirectory(
    {
      ...brazil,
      churches: [
        church({ id: 'h1', slug: 'com-horario', ...recife }),
        church({ id: 'h2', slug: 'sem-horario', ...recife, services: [] }),
        church({ id: 'h3', slug: 'sem-horario-fechada', ...recife, services: [], closed: true }),
        church({ id: 'h4', slug: 'sem-horario-longe', lat: -30, lng: -51, services: [] }),
      ],
    },
    'pt',
  )

  it('conta quantas o filtro de dia deixou de fora', () => {
    expect(countWithoutTimes(emptyFilters(), there)).toBe(0)
    expect(countWithoutTimes({ ...emptyFilters(), days: [0] }, there)).toBe(2)
    expect(countWithoutTimes({ ...emptyFilters(), withTimes: true }, there)).toBe(2)
  })

  it('num lugar, conta só as de perto', () => {
    const place = { name: 'Recife', region: 'PE', ...recife } as NonNullable<ReturnType<typeof emptyFilters>['place']>
    expect(countWithoutTimes({ ...emptyFilters(), days: [0], place }, there)).toBe(1)
  })
})
