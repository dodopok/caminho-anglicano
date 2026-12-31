import { describe, expect, it } from 'vitest'
import { cleanPayload, cleanServices } from '../lib/clean'
import { byDay, dayTimes, nextDate, nextService, nowIn, scheduleLine, serviceWhen } from '../lib/schedule'
import { createDirectory } from '../lib/directory'
import { bookChoice, bookFor, mainOrganization } from '../lib/ordo'
import { search, understand } from '../lib/search'
import { textFor } from '../lib/text'
import { timezoneOf } from '../lib/timezones'
import { brazil, church, cities, directory, unitedStates } from './fixtures'

describe('horários do cadastro', () => {
  it('junta o dia de uma linha com a hora da outra e descarta o que ficou pela metade', () => {
    expect(cleanServices([{ day: 0 }, { time: '10:00' }, { day: 3 }])).toEqual([{ day: 0, time: '10:00' }])
  })

  it('não toma por culto o sábado da secretaria', () => {
    const cleaned = cleanServices([
      { day: 5, time: '09:00', kind: 'office' },
      { day: 6, time: '09:00' },
      { day: 0, time: '09:00' },
    ])
    expect(nextService({ services: cleaned }, { day: 4, hour: 12 })?.service.day).toBe(0)
  })

  it('acha o próximo culto, também quando o de hoje já passou', () => {
    const { services } = church() as { services: NonNullable<ReturnType<typeof church>['services']> }
    expect(nextService({ services }, { day: 0, hour: 11 })).toMatchObject({ inDays: 0, service: { time: '18:00' } })
    expect(nextService({ services }, { day: 0, hour: 20 })).toMatchObject({ inDays: 7, service: { time: '10:00' } })
    expect(scheduleLine({ services }, textFor('pt'))).toBe('Domingo 10:00 e 18:00')
    expect(scheduleLine({ services }, textFor('en'))).toBe('Sunday 10 am and 6 pm')
    expect(['00:15', '08:30', '12:00', '19:05'].map(textFor('en').common.clock)).toEqual(['12:15 am', '8:30 am', '12 pm', '7:05 pm'])
  })

  it('usa o fuso do país', () => {
    const date = new Date('2026-12-28T02:00:00Z') // domingo, 23h, em São Paulo
    expect(nowIn('America/Sao_Paulo', date)).toEqual({ day: 0, hour: 23, date: '2026-12-27' })
    expect(nowIn('Europe/London', date)).toEqual({ day: 1, hour: 2, date: '2026-12-28' })
    expect(nextDate({ day: 0, time: '10:00' }, 'America/Sao_Paulo', date)).toBe('2027-01-03T10:00')
    expect(nextDate({ day: 0, time: '23:30' }, 'America/Sao_Paulo', date)).toBe('2026-12-27T23:30')
  })

  it('diz em que domingos do mês é o culto, e quando é o próximo', () => {
    const [pt, en] = [textFor('pt'), textFor('en')]
    const rural = {
      services: [
        { day: 0, time: '09:30', weeks: [1, 3] },
        { day: 3, time: '10:00' },
      ],
    }
    expect(scheduleLine(rural, en)).toBe('1st and 3rd Sunday 9:30 am')
    expect(scheduleLine(rural, pt)).toBe('1º e 3º domingo 09:30')
    expect(scheduleLine({ services: [{ day: 5, time: '19:00', weeks: [-1] }] }, pt)).toBe('Última sexta 19:00')
    expect(scheduleLine({ services: [{ day: 0, time: '10:00', weeks: [2, 3, 4, 5] }] }, en)).toBe('Sunday 10 am, except the 1st')
    expect(scheduleLine({ services: [{ day: 0, time: '10:00', weeks: [2, 3, 4, 5] }] }, pt)).toBe('Domingo 10:00, menos o 1º')

    const monthly = { services: [rural.services[0]!] }
    const now = { day: 1, hour: 9, date: '2027-01-04' } // o dia 3 foi o primeiro domingo
    const next = nextService(monthly, now)!
    expect(next).toMatchObject({ inDays: 13, date: '2027-01-17' })
    expect(serviceWhen(next, en)).toBe('Sunday, 17 January, 9:30 am')
    expect(serviceWhen(next, pt)).toBe('domingo, 17 de janeiro, 09:30')
    expect(nextService(rural, now)).toMatchObject({ inDays: 2 })
    expect(nextService({ services: [{ day: 0, time: '18:00', weeks: [-1] }] }, now)).toMatchObject({ date: '2027-01-31' })
    expect(nextService({ services: [{ day: 0, time: '18:00', weeks: [5] }] }, { ...now, date: '2027-02-01' })).toMatchObject({ date: '2027-05-30' })
    expect(nextDate(rural.services[0]!, 'Europe/London', new Date('2027-01-04T09:00:00Z'))).toBe('2027-01-17T09:30')
  })

  it('o culto que muda de forma a cada semana, sempre à mesma hora, é de toda semana', () => {
    const services = [
      { day: 0, time: '10:30', label: 'Holy Communion', weeks: [1, 3] },
      { day: 0, time: '10:30', label: 'Morning Worship', weeks: [2, 4] },
      { day: 0, time: '18:00', label: 'Evensong', weeks: [2] },
      { day: 0, time: '08:00', label: 'Holy Communion, BCP', weeks: [1, 3] },
      { day: 4, time: '10:00', weeks: [1] },
      { day: 4, time: '12:00' },
    ]
    expect(byDay({ services }).map((entry) => dayTimes(entry, textFor('en'), 'short'))).toEqual([
      'Sun 10:30 am',
      '1st and 3rd Sun 8 am',
      '2nd Sun 6 pm',
      'Thu 12 pm',
    ])
  })

  it('nos Estados Unidos e no Canadá o fuso é o do lugar, também nos estados cortados em dois', () => {
    const us = { code: 'US', timezone: 'America/New_York' }
    expect(timezoneOf({ region: 'NY', lat: 40.7, lng: -74 }, us)).toBe('America/New_York')
    expect(timezoneOf({ region: 'CA', lat: 34, lng: -118 }, us)).toBe('America/Los_Angeles')
    expect(timezoneOf({ region: 'FL', lat: 30.4, lng: -87.2 }, us)).toBe('America/Chicago') // Pensacola
    expect(timezoneOf({ region: 'FL', lat: 25.8, lng: -80.2 }, us)).toBe('America/New_York') // Miami
    expect(timezoneOf({ region: 'TN', lat: 35.96, lng: -83.9 }, us)).toBe('America/New_York') // Knoxville
    expect(timezoneOf({ region: 'PE', lat: -8, lng: -34.9 }, brazil.country)).toBe('America/Sao_Paulo')
    const ca = { code: 'CA', timezone: 'America/Toronto' }
    expect(timezoneOf({ region: 'BC', lat: 49.3, lng: -123.1 }, ca)).toBe('America/Vancouver')
    expect(timezoneOf({ region: 'ON', lat: 49.8, lng: -94.5 }, ca)).toBe('America/Winnipeg') // Kenora
    expect(timezoneOf({ region: 'PE', lat: 46.2, lng: -63.1 }, ca)).toBe('America/Halifax') // Charlottetown
    const au = { code: 'AU', timezone: 'Australia/Sydney' }
    expect(timezoneOf({ region: 'WA', lat: -31.95, lng: 115.86 }, au)).toBe('Australia/Perth')
    expect(timezoneOf({ region: 'NSW', lat: -31.95, lng: 141.45 }, au)).toBe('Australia/Broken_Hill')
    expect(timezoneOf({ region: 'NSW', lat: -33.87, lng: 151.2 }, au)).toBe('Australia/Sydney')
    const mx = { code: 'MX', timezone: 'America/Mexico_City' }
    expect(timezoneOf({ region: 'Chihuahua', lat: 31.65, lng: -106.4 }, mx)).toBe('America/Ciudad_Juarez')
    expect(timezoneOf({ region: 'Jalisco', lat: 20.68, lng: -103.35 }, mx)).toBe('America/Mexico_City')
  })

  it('só liga os filtros de dia e hora quando boa parte das igrejas tem horário', () => {
    const without = Array.from({ length: 9 }, (_, index) => church({ id: `s${index}`, slug: `sem-${index}`, services: [] }))
    expect(createDirectory({ ...brazil, churches: [church(), ...without] }, 'pt').hasTimes).toBe(false)
    expect(createDirectory({ ...brazil, churches: [church(), ...without.slice(0, 2)] }, 'pt').hasTimes).toBe(true)
    // Com poucos horários, "domingo de manhã" não pode esconder as igrejas de que ainda não sabemos a hora.
    const few = createDirectory({ ...brazil, churches: [church(), ...without] }, 'pt')
    const filters = understand('domingo de manhã recife', { directory: few, cities, lang: 'pt' })
    expect(filters).toMatchObject({ days: [], periods: [], text: '', place: { name: 'Recife' } })
    expect(search(filters, few)).toHaveLength(10)
    expect(understand('domingo de manhã recife', { directory, cities, lang: 'pt' })).toMatchObject({ days: [0], periods: ['morning'] })
  })
})

describe('arrumação do cadastro', () => {
  const clean = (over: Parameters<typeof church>[0]) => cleanPayload({ ...brazil, churches: [church(over)] }, [['Recife', 'PE', -8.05, -34.9]]).churches[0]!
  it('tira a diocese que é de outra jurisdição', () => {
    const payload = { ...brazil, dioceses: [{ slug: 'iab-recife', organization: 'iab', names: { pt: 'Recife', en: 'Recife' } }] }
    const diocese = (organization: string) => cleanPayload({ ...payload, churches: [church({ organization, diocese: 'iab-recife' })] }).churches[0]!.diocese
    expect([diocese('iab'), diocese('ieab')]).toEqual(['iab-recife', undefined])
  })

  it('tira cidade que na verdade é CEP ou sigla', () => {
    expect(clean({ city: 'PE' }).city).toBeUndefined()
    expect(clean({ city: 'CEP' }).city).toBeUndefined()
    expect(clean({ city: 'Boa Vista - Recife' }).city).toBe('Recife')
  })

  it('leva para o centro da cidade o ponto que caiu longe dela', () => {
    expect(clean({ lat: -23.5, lng: -46.6 })).toMatchObject({ lat: -8.05, lng: -34.9, approximate: true })
    expect(clean({}).approximate).toBeUndefined()
  })
})

describe('livro de oração', () => {
  const books = [
    { code: 'loc_1928_en', names: { pt: 'LOC 1928', en: 'BCP 1928' } },
    { code: 'loc_2019_en', names: { pt: 'LOC 2019', en: 'BCP 2019' } },
  ]
  const [first] = unitedStates.organizations
  const american = createDirectory({ ...unitedStates, books, organizations: [{ ...first!, books: ['loc_2019_en'] }] }, 'en')

  it('o que a igreja usa vale mais que o da jurisdição', () => {
    expect(bookFor(american, first!.slug)).toMatchObject({ fit: 0, book: { code: 'loc_2019_en' } })
    expect(bookFor(american, first!.slug, ['loc_1928_en'])).toMatchObject({ fit: 0, book: { code: 'loc_1928_en' } })
    expect(bookFor(american, first!.slug, ['desconhecido'])).toMatchObject({ fit: 0, book: { code: 'loc_2019_en' } })
  })

  it('em Porto Rico, o da jurisdição vem em espanhol, e a lista diz a língua de cada um', () => {
    const names = { pt: 'BCP da Igreja Episcopal', en: 'Episcopal Church BCP' }
    const both = [
      { code: 'loc_1979_en', names, year: 1979, language: 'en' },
      { code: 'loc_1979_es', names, year: 1979, language: 'es' },
    ]
    const country = { ...unitedStates.country, code: 'PR', books: ['loc_1979_es', 'loc_1979_en'] }
    const there = createDirectory({ ...unitedStates, country, books: both, organizations: [{ ...first!, books: ['loc_1979_en'] }] }, 'pt')
    expect(bookFor(there, first!.slug)).toMatchObject({ fit: 0, book: { code: 'loc_1979_es' } })
    expect(bookFor(there, first!.slug, ['loc_1979_en'])).toMatchObject({ book: { code: 'loc_1979_en' } })
    expect(both.map((book) => bookChoice(book, both, 'pt', textFor('pt')))).toEqual([
      'BCP da Igreja Episcopal, 1979, em inglês',
      'BCP da Igreja Episcopal, 1979, em espanhol',
    ])
  })

  it('na página de cidade ou estado, vale o livro da jurisdição com mais igrejas ali', () => {
    expect(mainOrganization(directory.items)).toBe('ieab')
    expect(mainOrganization(directory.items.filter((item) => item.city === 'Recife' && item.organization === 'iab'))).toBe('iab')
    expect(mainOrganization([])).toBeUndefined()
  })
})
