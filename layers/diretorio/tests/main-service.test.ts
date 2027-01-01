import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BCP, bcpUse, mainBooks, mainServices } from '../lib/main-service'
import { textFor } from '../lib/text'
import type { Church, Service } from '../lib/types'

const CW = 'cw_2005_en'
const sunday = (time: string, label: string, weeks?: number[]): Service => ({ day: 0, time, label, ...(weeks && { weeks }) })
const use = (services: Service[], books = [BCP], mainBook?: string) => bcpUse({ services, books, mainBook })

describe('culto principal de domingo', () => {
  it('é o da manhã que mais se repete, e não o das 8h nem o da noite', () => {
    const services = [sunday('08:00', 'Holy Communion, BCP'), sunday('10:00', 'Parish Communion'), sunday('18:00', 'Evensong, BCP')]
    expect(new Set(mainServices(services).map(({ label }) => label))).toEqual(new Set(['Parish Communion']))
    expect(use(services)).toBe('other')
    expect(use([sunday('09:30', 'Family Communion'), sunday('11:15', 'Matins, BCP', [1])])).toBe('other')
  })

  it('muda de semana para semana nas igrejas que alternam o livro', () => {
    expect(use([sunday('11:00', 'Holy Communion, BCP', [1]), sunday('11:00', 'Family Service', [3])])).toBe('sometimes')
    expect(use([sunday('11:00', 'Matins, BCP', [1, 3]), sunday('11:00', 'Holy Communion, BCP', [2, -1])])).toBe('main')
  })

  it('sem culto de manhã, vale o da tarde; só com o das 8h e o da noite, falta o principal', () => {
    expect(use([sunday('15:00', 'Evensong, BCP', [2])])).toBe('main')
    expect(use([sunday('08:00', 'Holy Communion, BCP'), sunday('17:30', 'Choral Evensong')])).toBe('unclear')
    expect(use([sunday('08:00', 'Holy Communion, BCP')])).toBe('unclear')
    expect(use([{ day: 3, time: '10:00', label: 'Holy Communion, BCP' }])).toBe('unclear')
  })

  it('não afirma que o principal é do 1662 quando a página também fala do Common Worship', () => {
    expect(use([sunday('10:00', 'Holy Communion, BCP')], [CW, BCP])).toBe('unclear')
  })

  it('o que a página da igreja diz vale mais do que os horários', () => {
    expect(use([{ day: 2, time: '08:00', label: 'Matins, BCP', weeks: [1] }], [BCP], BCP)).toBe('main')
    expect(use([], [BCP], BCP)).toBe('main')
  })

  it('"BCP" de outro país não é o livro de 1662', () => {
    expect(use([sunday('10:00', 'Holy Eucharist, BCP')], ['loc_1962_en'])).toBeNull()
  })

  it('o Ordo abre no livro do culto principal', () => {
    const early = [sunday('08:00', 'Holy Communion, BCP'), sunday('10:00', 'Worship')]
    expect(mainBooks({ services: early, books: [CW, BCP] })).toEqual([CW])
    expect(mainBooks({ services: early, books: [BCP] })).toEqual([])
    expect(mainBooks({ services: [sunday('11:00', 'Matins, BCP')], books: [BCP] })).toEqual([BCP])
    expect(mainBooks({ books: ['loc_1928_en'] })).toEqual(['loc_1928_en'])
  })
})

describe('o livro de 1662 nas fichas', () => {
  type Sheet = Pick<Church, 'slug' | 'answers' | 'organization'> & { data: Pick<Church, 'services' | 'books' | 'mainBook'> }
  const folder = join(process.cwd(), 'layers/diretorio/data/igrejas')
  const sheets = readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as Sheet[])
  const useOf = (slug: string) => bcpUse(sheets.find((sheet) => sheet.slug === slug)!.data)

  it('um culto BCP que não é o principal não prova que o culto da igreja é tradicional', () => {
    const wrong = sheets.filter(({ data, answers, organization }) => {
      const only = JSON.stringify(answers?.worship?.value) === '[["traditional"],[]]'
      const other = data.services?.some(({ label }) => /choral|traditional/i.test(label ?? ''))
      return organization === 'cofe' && only && !other && ['other', 'unclear'].includes(bcpUse(data) ?? '')
    })
    expect(wrong.map(({ slug }) => slug)).toEqual([])
  })

  it('as que usam o 1662 no culto principal aparecem assim', () => {
    for (const slug of ['st-michael-cornhill-city-of-london', 'st-james-garlickhythe-wrens-lantern-city-of-london', 'st-nicholas-remenham'])
      expect(useOf(slug), slug).toBe('main')
  })

  it('as que o usam só cedo ou no meio da semana, não', () => {
    for (const slug of ['st-johns-meads-eastbourne', 'st-dionis-church-parsons-green-hammersmith-and-fulham', 'st-mary-acton-ealing'])
      expect(useOf(slug), slug).toBe('other')
  })
})

describe('texto do culto', () => {
  it('não chama de "prayer book" a liturgia em geral: na Inglaterra isso é o livro de 1662', () => {
    for (const lang of ['pt', 'en'] as const) {
      const t = textFor(lang)
      const hints = t.quiz.questions.find(({ id }) => id === 'worship')!.options!.map(({ hint }) => hint)
      for (const text of [...Object.values(t.worshipSentences), ...hints]) expect(text).not.toMatch(/prayer book|livro de oração/i)
      expect(Object.values(t.church.bcp).every((text) => text.includes('1662'))).toBe(true)
    }
  })
})
