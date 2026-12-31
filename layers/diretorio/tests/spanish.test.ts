import { beforeAll, describe, expect, it } from 'vitest'
import countriesData from '../data/paises.json'
import dioceses from '../data/dioceses.json'
import organizationsData from '../data/jurisdicoes.json'
import books from '../data/livros-de-oracao.json'
import questions from '../data/perguntas.json'
import regions from '../data/regioes.json'
import { cleanPayload } from '../lib/clean'
import { createDirectory } from '../lib/directory'
import { bookFor, countryBooks } from '../lib/ordo'
import { pathFor, parseRest, pathsFor } from '../lib/routes'
import { citiesFrom, understand } from '../lib/search'
import { joinAnd, spanishDiocese, withPlace } from '../lib/spanish'
import { provideSpanishNames } from '../lib/spanish-names'
import { descriptionIn, serviceName } from '../lib/translate'
import { loadText, textFor } from '../lib/text'
import type { CountryPayload } from '../lib/types'
import { brazil, church } from './fixtures'

/** Todo nome ou texto que os dados dão em português e em inglês, com o caminho até ele. */
function withoutSpanish(value: unknown, path = ''): string[] {
  if (!value || typeof value !== 'object') return []
  const missing = 'pt' in value && 'en' in value && !(value as { es?: unknown }).es ? [path] : []
  return [...missing, ...Object.entries(value).flatMap(([key, entry]) => withoutSpanish(entry, `${path}/${key}`))]
}

const spain: CountryPayload = {
  country: { code: 'ES', slug: 'espanha', slugEn: 'spain', names: { pt: 'Espanha', en: 'Spain', es: 'España' }, coverage: 3, timezone: 'Europe/Madrid' },
  regions: [{ code: 'Comunidad de Madrid', names: { pt: 'Comunidade de Madri', en: 'Community of Madrid', es: 'Comunidad de Madrid' } }],
  organizations: [
    {
      slug: 'iere',
      acronym: 'IERE',
      names: { pt: 'Igreja Espanhola Reformada Episcopal', en: 'Spanish Reformed Episcopal Church', es: 'Iglesia Española Reformada Episcopal' },
      answers: {},
    },
  ],
  dioceses: [],
  churches: [
    church({ city: 'Madrid', region: 'Comunidad de Madrid', organization: 'iere', languages: ['es', 'en'] }),
    church({ id: 'c2', slug: 'otra', city: 'Madrid', region: 'Comunidad de Madrid', organization: 'iere', languages: ['es'] }),
  ],
  books: [],
}

describe('dados em espanhol', () => {
  it('país, região, jurisdição, diocese, livro e pergunta têm o nome nas três línguas', () => {
    expect(withoutSpanish({ countriesData, regions, organizationsData, dioceses, books, questions })).toEqual([])
  })

  it('o que o banco guardou sem espanhol usa o inglês, ou o português no Brasil', () => {
    const name = { pt: 'Diocese Nova', en: 'New Diocese' } as CountryPayload['country']['names']
    const saved = (payload: CountryPayload) => cleanPayload({ ...payload, dioceses: [{ slug: 'nova', organization: 'x', names: name }] }).dioceses[0]!.names.es
    expect(saved(brazil)).toBe('Diocese Nova')
    expect(saved(spain)).toBe('New Diocese')
  })
})

/** Toda frase dos textos, com o caminho até ela; as listas por país contam pelo tamanho. */
const shapeOf = (value: unknown, path = ''): string[] =>
  value && typeof value === 'object' ? Object.entries(value).flatMap(([key, entry]) => shapeOf(entry, `${path}/${key}`)) : [path]

describe('textos em espanhol', () => {
  it('têm as mesmas frases do português, sem o verbo que não usamos', async () => {
    await loadText('es')
    await loadText('pt')
    const spanish = shapeOf(textFor('es'))
    const portuguese = shapeOf(textFor('pt'))
    // As perguntas por país mudam com quem lê: a Espanha e o México têm as suas, e o Brasil tem menos.
    expect(portuguese.filter((path) => !spanish.includes(path) && !path.startsWith('/home/faqChurches'))).toEqual([])
    expect(JSON.stringify(textFor('es'))).not.toMatch(/\brez(a|ar|as|o|os)\b/i)
  })
})

describe('endereços em espanhol', () => {
  it('levam o país escrito em espanhol, menos na Espanha, e voltam à mesma página', () => {
    expect(pathFor({ view: 'home' }, spain.country, 'es')).toBe('/iglesias')
    expect(pathsFor({ view: 'quiz' }, brazil.country).es).toBe('/iglesias/brasil/test')
    const path = pathFor({ view: 'place', region: 'PE', city: 'Recife' }, brazil.country, 'es', brazil.regions)
    expect(path).toBe('/iglesias/brasil/en/pe/recife')
    expect(parseRest(path.split('/').slice(3), 'es', 'BR', brazil.regions)).toMatchObject({ view: 'place', region: 'PE' })
  })
})

describe('busca em espanhol', () => {
  const directory = createDirectory(spain, 'es')
  const context = { directory, cities: citiesFrom([['Madrid', 'Comunidad de Madrid', 40.4, -3.7]], directory), lang: 'es' as const }
  const find = (typed: string) => understand(typed, context)

  it('entende dia, parte do dia, língua e cidade', () => {
    const filters = find('culto en inglés el domingo por la mañana en Madrid')
    expect(filters).toMatchObject({ english: true, days: [0], periods: ['morning'] })
    expect(filters.place?.name).toBe('Madrid')
    expect(filters.text).toBe('')
    expect(find('misa el miércoles por la noche')).toMatchObject({ days: [3], periods: ['evening'] })
    expect(find('mañana por la mañana').days).toHaveLength(1)
  })

  it('o nome da igreja vem antes da palavra "reformada"', () => {
    expect(find('Iglesia Española Reformada Episcopal')).toMatchObject({ organizations: ['iere'], traditions: [] })
    expect(find('iglesia reformada').traditions).toEqual(['reformed'])
    expect(find('sábado y domingo')).toMatchObject({ days: [0, 6], text: '' })
  })
})

describe('Ordo em espanhol', () => {
  it('o livro em espanhol vem primeiro, sem trocar o livro da própria igreja', () => {
    const books = [
      { code: 'cw_2005_en', names: { pt: 'Common Worship', en: 'Common Worship', es: 'Common Worship' }, language: 'en', year: 2005 },
      { code: 'loc_1979_es', names: { pt: 'LOC', en: 'BCP', es: 'LOC' }, language: 'es', year: 1979 },
    ]
    const open = (lang: 'en' | 'es') => createDirectory({ ...spain, books }, lang)
    expect(countryBooks(open('es'))[0]!.code).toBe('loc_1979_es')
    expect(countryBooks(open('en'))[0]!.code).toBe('cw_2005_en')
    expect(bookFor(open('es'), 'iere', ['cw_2005_en'])!.book.code).toBe('cw_2005_en')
  })
})

describe('frases em espanhol', () => {
  beforeAll(provideSpanishNames)

  it('"y" vira "e" antes de i, e o lugar leva o artigo que pede', () => {
    expect(joinAnd(['Anglicana', 'Independientes'])).toBe('Anglicana e Independientes')
    expect(joinAnd(['A', 'B', 'C'])).toBe('A, B y C')
    expect(withPlace('Islas Baleares')).toBe('en las')
    expect(withPlace('Florida')).toBe('en')
    expect(spanishDiocese('Oxford')).toBe('Diócesis de Oxford')
  })

  it('os cultos ganham nome em espanhol, e o texto da igreja só quando há tradução', () => {
    expect(serviceName('Holy Eucharist', 'es')).toMatch(/Eucarist/i)
    expect(serviceName('Evensong', 'es')).not.toBe('Evensong')
    expect(descriptionIn('Somos una comunidad abierta.', 'es', 'es')).toEqual({ text: 'Somos una comunidad abierta.', translated: false, original: false })
    expect(descriptionIn('Algo que ninguém traduziu.', 'es', 'pt').original).toBe(true)
  })
})
