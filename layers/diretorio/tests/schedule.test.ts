import { describe, expect, it } from 'vitest'
import { cleanPayload, cleanServices } from '../lib/clean'
import { nextDate, nextService, nowIn, scheduleLine } from '../lib/schedule'
import { textFor } from '../lib/text'
import { brazil, church } from './fixtures'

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
  })

  it('usa o fuso do país', () => {
    const date = new Date('2026-12-28T02:00:00Z') // domingo, 23h, em São Paulo
    expect(nowIn('America/Sao_Paulo', date)).toEqual({ day: 0, hour: 23 })
    expect(nowIn('Europe/London', date)).toEqual({ day: 1, hour: 2 })
    expect(nextDate({ day: 0, time: '10:00' }, 'America/Sao_Paulo', date)).toBe('2027-01-03T10:00')
    expect(nextDate({ day: 0, time: '23:30' }, 'America/Sao_Paulo', date)).toBe('2026-12-27T23:30')
  })
})

describe('arrumação do cadastro', () => {
  const clean = (over: Parameters<typeof church>[0]) => cleanPayload({ ...brazil, churches: [church(over)] }, [['Recife', 'PE', -8.05, -34.9]]).churches[0]!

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
