import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { provideSpanishNames } from '../lib/spanish-names'
import { clergyLine, clergyName, descriptionIn, isTranslated, serviceName } from '../lib/translate'

const folder = join(process.cwd(), 'layers/diretorio/data/igrejas')
interface Sheet {
  data: { services?: Array<{ label?: string }>; clergy?: string[] }
}
const sheets = readdirSync(folder)
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as Sheet[])
const labels = new Set(sheets.flatMap(({ data }) => (data.services ?? []).flatMap(({ label }) => label ?? [])))
const clergy = sheets.flatMap(({ data }) => data.clergy ?? [])

// Com o espanhol registrado, `isTranslated` também o exige.
beforeAll(provideSpanishNames)

describe('nome do culto nas três línguas', () => {
  it('traduz o que os sites americanos usam', () => {
    expect(serviceName('Holy Eucharist, Rite II', 'pt')).toBe('Santa Eucaristia, Rito II')
    expect(serviceName('Choral Evensong', 'pt')).toBe('Oração da Tarde com coro')
    expect(serviceName('Contemplative Service', 'pt')).toBe('Culto contemplativo')
    expect(serviceName('Sung Mass, Rite I', 'pt')).toBe('Missa cantada, Rito I')
    expect(serviceName('Santa Eucaristía', 'en')).toBe('Holy Eucharist')
  })

  it('traduz o que as igrejas brasileiras escrevem', () => {
    expect(serviceName('Estudo bíblico', 'en')).toBe('Bible study')
    expect(serviceName('EBD', 'en')).toBe('Sunday school')
    expect(serviceName('Estudo bíblico', 'pt')).toBe('Estudo bíblico')
  })

  it('deixa como está o que não conhece', () => {
    expect(serviceName('Rock Mass', 'pt')).toBe('Rock Mass')
    expect(serviceName(undefined, 'pt')).toBeUndefined()
  })

  it('tem tradução para todos os nomes das fichas', () => {
    expect([...labels].filter((label) => !isTranslated(label))).toEqual([])
  })

  it('nunca escreve "rezar" nem "rezada"', () => {
    expect([...labels].map((label) => serviceName(label, 'pt')).filter((label) => /rez[ae]/i.test(label))).toEqual([])
    expect([...labels].map((label) => serviceName(label, 'es')).filter((label) => /\brez[aoe]/i.test(label))).toEqual([])
  })
})

describe('clero', () => {
  it('traduz a função e mantém o nome', () => {
    expect(clergyName('The Rev. Ana Lima, Rector', 'pt')).toBe('The Rev. Ana Lima, reitor(a)')
    expect(clergyName('The Rev. Ana Lima, Interim Vicar', 'pt')).toBe('The Rev. Ana Lima, vigário(a) (interino/a)')
    expect(clergyName('The Rev. Ana Lima, Rector', 'en')).toBe('The Rev. Ana Lima, Rector')
    expect(clergyLine(['Rev. Ana Lima', 'Rev. Rui Reis'], 'pt')).toBe('Rev. Ana Lima, Rev. Rui Reis')
    expect(clergyLine(['The Rev. Ana Lima, Dean', 'The Rev. Rui Reis'], 'en')).toBe('The Rev. Ana Lima, Dean; The Rev. Rui Reis')
  })

  it('conhece todas as funções das fichas', () => {
    expect(clergy.filter((person) => person.includes(', ') && clergyName(person, 'pt') === person)).toEqual([])
    expect(clergy.filter((person) => person.includes(', ') && clergyName(person, 'pt') !== person && clergyName(person, 'es') === person)).toEqual([])
  })
})

describe('apresentação da igreja', () => {
  it('traduz a que conhece e avisa', () => {
    expect(descriptionIn('Sacramental, litúrgica e carioca', 'en', 'pt')).toMatchObject({ translated: true, original: false })
    expect(descriptionIn('Sacramental, litúrgica e carioca', 'pt', 'pt')).toMatchObject({ translated: false, original: false })
  })

  it('mostra a desconhecida como a igreja escreveu', () => {
    expect(descriptionIn('Uma igreja nova', 'en', 'pt')).toEqual({ text: 'Uma igreja nova', translated: false, original: true })
    expect(descriptionIn('⛪ 🏠', 'en', 'pt').original).toBe(false)
  })
})
