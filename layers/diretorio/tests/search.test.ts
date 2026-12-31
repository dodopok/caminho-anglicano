import { describe, expect, it } from 'vitest'
import { cityLabel, cityName, createDirectory, regionAfter } from '../lib/directory'
import { normalize } from '../lib/normalize'
import { textFor } from '../lib/text'
import type { City } from '../lib/types'

import {
  citiesFrom,
  countWithoutTimes,
  emptyFilters,
  exactName,
  filtersFromQuery,
  filtersToQuery,
  findCity,
  isArea,
  localWords,
  matchingCities,
  regionWord,
  restoreFilters,
  search,
  similarCities,
  tagsOf,
  titleOf,
  understand,
  wayOut,
} from '../lib/search'
import { brazil, church, cities, directory, unitedStates } from './fixtures'

const context = { directory, cities, lang: 'pt' as const }
const wednesday = { day: 3, hour: 9 }
const slugs = (typed: string) => search(understand(typed, context, wednesday), directory).map(({ item }) => item.slug)

describe('a região depois da cidade', () => {
  it('sai quando repete a cidade ou quando ninguém a escreve', () => {
    expect(regionAfter('London', 'London')).toBe('')
    expect(regionAfter('Kingston', 'Kingston and St. Andrew')).toBe('')
    expect(regionAfter('Colombo', 'Western')).toBe('')
    expect(regionAfter('Stony Hill', 'Kingston and St. Andrew')).toBe('Kingston and St. Andrew')
    expect(regionAfter('', 'Western')).toBe('Western')
    expect(regionAfter('York', 'North Yorkshire')).toBe('North Yorkshire')
  })
})

describe('região de nome composto', () => {
  it('é achada por qualquer das metades, mas a cidade vem antes', () => {
    const joined = { code: 'Kingston and St. Andrew', names: { pt: 'Kingston e St. Andrew', en: 'Kingston and St. Andrew', es: 'Kingston y St. Andrew' } }
    const jamaica = { ...context, directory: { ...directory, regions: [...directory.regions, joined] } }
    expect(understand('St Andrew', jamaica).region).toBe('Kingston and St. Andrew')
    expect(understand('Kingston e St. Andrew', jamaica).region).toBe('Kingston and St. Andrew')
    const kingston = { ...cities[0]!, key: 'kingston', name: 'Kingston', region: joined.code, aliases: undefined }
    expect(understand('Kingston', { ...jamaica, cities: [...cities, kingston] }).place?.name).toBe('Kingston')
  })
})

describe('nomes de cidade na Ásia', () => {
  it('acham as cidades pelo jeito antigo e com "City" no fim', () => {
    const inCountry = (code: string) => ({ ...directory, country: { ...directory.country, code } })
    const find = (code: string, name: string, region: string, typed: string) => findCity(citiesFrom([[name, region, 0, 0]], inCountry(code)), typed)?.name
    expect(find('PH', 'Baguio', 'Benguet', 'baguio city')).toBe('Baguio')
    expect(find('US', 'Boston', 'MA', 'boston city')).toBeUndefined()
    expect(find('KR', 'Busan', 'Busan', 'pusan')).toBe('Busan')
    expect(find('KR', 'Seoul', 'Seoul', 'seul')).toBe('Seoul')
    expect(find('JP', 'Kyoto', 'Kyoto', 'quioto')).toBe('Kyoto')
  })
})

describe('nomes de cidade da América Latina, da Ásia e do Oriente Médio', () => {
  it('acham as cidades em português, na língua do país e pelo jeito antigo', () => {
    const find = (code: string, name: string, region: string, typed: string) =>
      findCity(citiesFrom([[name, region, 0, 0]], { ...directory, country: { ...directory.country, code } }), normalize(typed))?.name
    expect(find('CU', 'Havana', 'Havana', 'la habana')).toBe('Havana')
    expect(find('PA', 'Panama City', '', 'cidade do panamá')).toBe('Panama City')
    expect(find('PA', 'Panama City', '', 'ciudad de panama')).toBe('Panama City')
    expect(find('ID', 'Jakarta', 'Jakarta', 'jacarta')).toBe('Jakarta')
    expect(find('MM', 'Yangon', 'Yangon', 'rangoon')).toBe('Yangon')
    expect(find('IL', 'Jerusalem', '', 'jerusalém')).toBe('Jerusalem')
    expect(find('IL', 'Acre', '', 'akko')).toBe('Acre')
  })
})

describe('título da busca numa região', () => {
  const title = (code: string, region: string, lang: 'pt' | 'en', pt = region) => {
    const there = { ...directory, country: { ...directory.country, code }, regions: [{ code: region, names: { pt, en: region } }] }
    return titleOf(emptyFilters({ region }), there, textFor(lang), lang)
  }
  it('usa a palavra do país, e nenhuma quando o nome já diz o que é', () => {
    expect(title('JP', 'Nagano', 'pt')).toMatch(/ na província Nagano$/)
    expect(title('JP', 'Nagano', 'en')).toMatch(/ in the prefecture of Nagano$/)
    expect(title('KR', 'Seoul', 'pt', 'Seul')).toMatch(/ em Seul$/)
    expect(title('HK', 'Hong Kong Island', 'pt', 'Ilha de Hong Kong')).toMatch(/ na Ilha de Hong Kong$/)
    expect(title('HK', 'Hong Kong Island', 'en')).toMatch(/ on Hong Kong Island$/)
    expect(title('HK', 'New Territories', 'pt', 'Novos Territórios')).toMatch(/ nos Novos Territórios$/)
    expect(title('PH', 'Mountain Province', 'en')).toMatch(/ in Mountain Province$/)
    expect(title('US', 'Rhode Island', 'en')).toMatch(/ in the state of Rhode Island$/)
    expect(title('HN', 'Copán', 'pt')).toMatch(/ no departamento Copán$/)
    expect(title('HN', 'Islas de la Bahía', 'pt', 'Ilhas da Baía')).toMatch(/ nas Ilhas da Baía$/)
    expect(title('ID', 'Riau Islands', 'en')).toMatch(/ in the Riau Islands$/)
    expect(title('DO', 'Distrito Nacional', 'pt')).toMatch(/ no Distrito Nacional$/)
    expect(title('BS', 'New Providence', 'pt')).toMatch(/ em New Providence$/)
  })
})

describe('busca em uma frase só', () => {
  it('entende dia, período e cidade', () => {
    const filters = understand('culto domingo de manhã no Recife', context, wednesday)
    expect(filters).toMatchObject({ days: [0], periods: ['morning'], text: '' })
    expect(filters.place?.name).toBe('Recife')
  })

  it('entende "hoje" pelo dia do país', () => {
    expect(understand('culto hoje', context, wednesday).days).toEqual([3])
  })

  it('entende jurisdição, idioma e tradição', () => {
    expect(understand('IEAB', context).organizations).toEqual(['ieab'])
    expect(understand('igreja em inglês', context).english).toBe(true)
    expect(understand('church in english', { ...context, directory: { ...context.directory, items: [] } }).english).toBe(false)
    expect(understand('anglocatólica', context).traditions).toEqual(['anglo-catholic'])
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

  it('entende o código postal da Inglaterra e o condado depois da cidade', () => {
    const churches = [
      church({ id: 'e1', slug: 'brighton', postalCode: 'BN2 9ZB', city: 'Brighton', region: 'East Sussex' }),
      church({ id: 'e2', slug: 'alfriston', postalCode: 'BN26 5TL', city: 'Alfriston', region: 'East Sussex' }),
      church({ id: 'e3', slug: 'reigate', postalCode: 'RH2 7RN', city: 'Reigate', region: 'Surrey' }),
      church({ id: 'e4', slug: 'londres', postalCode: 'SW1P 3PA', city: 'London', region: 'London', lat: 51.499, lng: -0.127 }),
    ]
    const country = { ...unitedStates.country, code: 'ENG', names: { pt: 'Inglaterra', en: 'England' }, coverage: 3 as const }
    const regions = ['East Sussex', 'Surrey', 'London'].map((code) => ({ code, names: { pt: code, en: code === 'London' ? 'Greater London' : code } }))
    const places: City[] = [
      { name: 'Reigate', region: 'Surrey', lat: 51.24, lng: -0.2, key: 'reigate', churches: 1 },
      { name: 'London', region: 'London', lat: 51.51, lng: -0.13, key: 'london', churches: 1 },
    ]
    const there = { directory: createDirectory({ ...unitedStates, country, regions, churches }, 'en'), cities: places, lang: 'en' as const }
    expect(understand('SW1A 1AA', there).place).toMatchObject({ name: 'SW1A 1AA', postalCode: true, lat: 51.499 })
    expect(understand('BN2', there).place).toMatchObject({ region: 'East Sussex' })
    expect(understand('rh1', there).place).toMatchObject({ name: 'RH1', region: 'Surrey' })
    expect(understand('Reigate, Surrey', there).place).toMatchObject({ name: 'Reigate' })
    expect(understand('surrey', there).region).toBe('Surrey')
    expect(
      cityLabel(
        there.directory.items.find(({ city }) => city === 'London')!,
        there.directory,
        '',
      ),
    ).toBe('London')
    expect(regionWord('Churches by state', there.directory, 'en')).toBe('Churches by county')
    expect(regionWord('Toque num estado para abrir', there.directory, 'pt')).toBe('Toque num condado para abrir')
  })

  it('põe o artigo nas cidades que o pedem', () => {
    const near = (name: string, region: string) => titleOf(emptyFilters({ place: { name, region, lat: 0, lng: 0 } }), directory, textFor('pt'), 'pt')
    expect(near('Cape Town', 'Western Cape')).toBe('Igrejas perto da Cidade do Cabo')
    expect(near('Rio de Janeiro', 'RJ')).toBe('Igrejas perto do Rio de Janeiro')
    expect(near('Porto Alegre', 'RS')).toBe('Igrejas perto de Porto Alegre')
  })

  it('entende o Eircode, o código da Irlanda do Norte e os de quatro números', () => {
    const at = (code: string, churches: Array<ReturnType<typeof church>>) => ({
      directory: createDirectory({ ...unitedStates, country: { ...unitedStates.country, code, coverage: 3 as const }, churches }, 'en'),
      cities: [],
      lang: 'en' as const,
    })
    const ireland = at('IE', [
      church({ id: 'i1', slug: 'dublin', postalCode: 'D08 H6X3', region: 'Dublin' }),
      church({ id: 'i2', slug: 'cork', postalCode: 'T12 V295', region: 'Cork' }),
      church({ id: 'i3', slug: 'belfast', postalCode: 'BT7 1LB', region: 'Antrim' }),
    ])
    expect(understand('D08 AB12', ireland).place).toMatchObject({ name: 'D08 AB12', region: 'Dublin' })
    expect(understand('t12', ireland).place).toMatchObject({ region: 'Cork' })
    expect(understand('BT9 5AA', ireland).place).toMatchObject({ region: 'Antrim' })
    const australia = at('AU', [
      church({ id: 'a1', slug: 'sydney', postalCode: '2000', region: 'NSW' }),
      church({ id: 'a2', slug: 'perth', postalCode: '6000', region: 'WA' }),
    ])
    expect(understand('6005', australia).place).toMatchObject({ name: 'postcode 6005', region: 'WA' })
    expect(understand('6005', { ...australia, lang: 'pt' }).place).toMatchObject({ name: 'código postal 6005' })
  })

  it('chama de ilha o que nas Ilhas Virgens não é estado', () => {
    const there = { country: { ...unitedStates.country, code: 'VI' } }
    expect(regionWord('Churches by state', there, 'en')).toBe('Churches by island')
    expect(regionWord('Tap a state to open it', there, 'en')).toBe('Tap an island to open it')
    expect(regionWord('in the state of', there, 'en')).toBe('on the island of')
    expect(regionWord('Toque num estado para abrir', there, 'pt')).toBe('Toque numa ilha para abrir')
    expect(regionWord('no estado', { country: { ...there.country, code: 'CA' } }, 'pt')).toBe('na província')
    expect(regionWord('no estado', unitedStates, 'pt')).toBe('no estado')
    expect(regionWord('Toque num estado para abrir', { country: { ...there.country, code: 'UY' } }, 'pt')).toBe('Toque num departamento para abrir')
    expect(regionWord('Toque num estado para abrir', { country: { ...there.country, code: 'CL' } }, 'pt')).toBe('Toque numa região para abrir')
    expect(regionWord('Tap a state to open it', { country: { ...there.country, code: 'SCT' } }, 'en')).toBe('Tap a council area to open it')
  })

  it('sabe que o Algarve é uma área, e não uma cidade sem igreja', () => {
    expect(isArea({ name: 'Algarve', region: '' })).toBe(true)
    expect(isArea({ name: 'Lisboa', region: '' })).toBe(false)
  })

  it('sabe que Tenerife é uma ilha, e que a de Almería é uma costa', () => {
    expect(isArea({ name: 'Tenerife', region: 'Canarias' })).toBe(true)
    expect(isArea({ name: 'La Palma', region: 'CA' })).toBe(false)
  })

  it('acha a cidade europeia em português, em inglês e na língua dali', () => {
    const rows: Array<[string, string, number, number]> = [
      ['Rome', '', 41.89, 12.51],
      ['Florence', '', 43.77, 11.25],
    ]
    const italy = { ...context, cities: citiesFrom(rows, directory) }
    for (const typed of ['roma', 'Rome', 'igreja em Roma']) expect(understand(typed, italy).place?.name).toBe('Rome')
    expect(understand('Firenze', italy).place?.name).toBe('Florence')
    expect(matchingCities(italy.cities, 'flore', 3).map((city) => city.name)).toEqual(['Florence'])
  })

  it('não traduz a cidade americana de mesmo nome', () => {
    expect(cityName('Rome', 'pt', 'GA')).toBe('Rome')
    expect(cityName('Rome', 'pt', '')).toBe('Roma')
    expect(cityName('Madrid', 'pt', 'Madrid')).toBe('Madri')
    expect(cityName('Rome', 'en', '')).toBe('Rome')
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
      periods: ['morning', 'evening'],
      organizations: ['iab', 'ieab'],
      traditions: ['evangelical', 'reformed'],
      women: 'yes',
      marriages: ['man-woman', 'blessings'],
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

describe('mais de uma escolha no mesmo filtro', () => {
  const t = textFor('pt')
  const found = (over: Parameters<typeof emptyFilters>[0]) => search(emptyFilters(over), directory).length

  it('soma as jurisdições, as tradições e os casamentos, e cruza um filtro com o outro', () => {
    expect([found({ organizations: ['iab'] }), found({ organizations: ['ieab'] }), found({ organizations: ['iab', 'ieab'] })]).toEqual([1, 2, 3])
    expect(found({ traditions: ['evangelical', 'broad'] })).toBe(3)
    expect(found({ marriages: ['man-woman', 'inclusive'] })).toBe(3)
    expect(found({ periods: ['morning', 'evening'] })).toBe(2)
    expect(found({ organizations: ['iab', 'ieab'], traditions: ['broad'] })).toBe(2)
  })

  it('tira uma escolha sem mexer nas outras', () => {
    const filters = emptyFilters({ organizations: ['iab', 'ieab'] })
    const tags = tagsOf(filters, directory, t, 'pt')
    expect(tags.map((tag) => tag.label)).toEqual(['IAB', 'IEAB'])
    tags[0]!.remove(filters)
    expect(filters.organizations).toEqual(['ieab'])
  })

  it('diz no título quais são', () => {
    expect(titleOf(emptyFilters({ organizations: ['iab', 'ieab'] }), directory, t, 'pt')).toBe('Igrejas: IAB e IEAB')
  })

  it('entende as siglas digitadas juntas', () => {
    for (const typed of ['IAB, IEAB', 'IAB ou IEAB', 'iab e ieab no Recife']) {
      const filters = understand(typed, context)
      expect(filters).toMatchObject({ organizations: ['iab', 'ieab'], text: '' })
    }
    expect(understand('sábado e domingo', context)).toMatchObject({ days: [0, 6], text: '' })
  })

  it('sem resultado, oferece tirar o filtro inteiro, e não uma escolha só', () => {
    const filters = emptyFilters({ region: 'SP', days: [0, 6] })
    const out = wayOut(filters, directory, t, 'pt', new Set())
    expect(out.map(({ tag, count }) => [tag.label, count])).toEqual([
      ['São Paulo', 2],
      ['domingo e sábado', 1],
    ])
  })

  it('do endereço, aceita uma ou várias e ignora a que não existe', () => {
    expect(filtersFromQuery({ org: 'iab' }, context).organizations).toEqual(['iab'])
    expect(filtersFromQuery({ org: 'iab,nada,ieab,iab' }, context).organizations).toEqual(['iab', 'ieab'])
  })

  it('abre as buscas guardadas no aparelho antes desta mudança', () => {
    const { periods, organizations, traditions, marriages, ...rest } = emptyFilters({ text: 'catedral' })
    expect([periods, organizations, traditions, marriages].flat()).toEqual([])
    expect(restoreFilters({ ...rest, period: 'morning', organization: 'iab', tradition: null, marriage: null })).toEqual(
      emptyFilters({ text: 'catedral', periods: ['morning'], organizations: ['iab'] }),
    )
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
