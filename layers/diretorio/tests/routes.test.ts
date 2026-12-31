import { describe, expect, it } from 'vitest'
import { globalPaths, INFO_VIEWS, oldFinderPath, parseRest, pathFor, placeAbove, splitCountry, type DirectoryRoute } from '../lib/routes'
import type { CountryPayload, Lang } from '../lib/types'
import { brazil, countries, unitedStates } from './fixtures'

const parse = (path: string, lang: Lang, payload: CountryPayload) => {
  const { countryCode, rest } = splitCountry(path.split('/').slice(2), lang, countries)
  expect(countryCode).toBe(payload.country.code)
  return parseRest(rest, lang, countryCode, payload.regions)
}

describe('endereços do diretório', () => {
  it('mantém os endereços brasileiros que o Google já conhece', () => {
    expect(pathFor({ view: 'home' }, brazil.country, 'pt')).toBe('/igrejas')
    expect(pathFor({ view: 'church', organization: 'iab', slug: 'recife' }, brazil.country, 'pt')).toBe('/igrejas/iab/recife')
    expect(pathFor({ view: 'place', region: 'PE', city: 'Recife' }, brazil.country, 'pt', brazil.regions)).toBe('/igrejas/localidade/pe/recife')
  })

  it('em inglês diz sempre o país, menos no início dos Estados Unidos', () => {
    expect(pathFor({ view: 'home' }, unitedStates.country, 'en')).toBe('/churches')
    expect(pathFor({ view: 'diocese', slug: 'tec-new-york' }, unitedStates.country, 'en')).toBe('/churches/us/dioceses/tec-new-york')
    expect(pathFor({ view: 'church', organization: 'iab', slug: 'recife' }, brazil.country, 'en')).toBe('/churches/brazil/iab/recife')
  })

  const routes: DirectoryRoute[] = [
    { view: 'home' },
    { view: 'search' },
    { view: 'quiz' },
    { view: 'organizations' },
    { view: 'add' },
    { view: 'brand' },
    ...INFO_VIEWS.map((view) => ({ view })),
    { view: 'organization', slug: 'tec' },
    { view: 'diocese', slug: 'tec-new-york' },
    { view: 'church', organization: 'tec', slug: 'x' },
  ]
  it.each(routes)('todo endereço gerado é lido de volta: $view', (route) => {
    for (const lang of ['pt', 'en'] as const) {
      for (const payload of [brazil, unitedStates]) expect(parse(pathFor(route, payload.country, lang, payload.regions), lang, payload)).toEqual(route)
    }
  })

  it('uma página do site todo tem um endereço só para o Google, sem país', () => {
    expect(globalPaths('data')).toEqual({ pt: '/igrejas/sobre-os-dados', en: '/churches/about-the-data', es: '/iglesias/sobre-los-datos' })
    expect(globalPaths('policy').pt).toBe(pathFor({ view: 'policy' }, brazil.country, 'pt'))
    expect(globalPaths('policy').en).toBe(pathFor({ view: 'policy' }, unitedStates.country, 'en'))
  })

  it('não aceita pedaços a mais', () => {
    expect(parse('/igrejas/iab/recife/outra', 'pt', brazil)).toBeNull()
    expect(parse('/igrejas/localidade', 'pt', brazil)).toBeNull()
  })

  it('uma cidade que não existe leva ao estado, e um estado que não existe, ao país', () => {
    const above = (path: string) => placeAbove(path.split('/').slice(2), 'pt', 'BR', brazil.regions)
    expect(above('/igrejas/localidade/pe/pe')).toEqual({ view: 'place', region: 'PE' })
    expect(above('/igrejas/localidade/centro-oeste/brasilia')).toEqual({ view: 'home' })
    expect(above('/igrejas/localidade')).toBeNull()
    expect(above('/igrejas/iab/recife')).toBeNull()
  })

  it('o antigo /localizador leva ao diretório, com a jurisdição pedida', () => {
    expect(oldFinderPath({})).toBe('/igrejas')
    expect(oldFinderPath({ jurisdicao: 'IEAB' })).toBe('/igrejas/ieab')
    expect(oldFinderPath({ jurisdicao: '//outro.site' })).toBe('/igrejas')
    expect(oldFinderPath({ cadastrar: '', utm_source: 'x' })).toBe('/igrejas?cadastrar')
  })
})
