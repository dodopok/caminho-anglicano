import { describe, it, expect } from 'vitest'
import type { Church } from '../types/church'
import {
  churchDescription,
  churchPath,
  churchStructuredData,
  churchTitle,
  formatSchedule,
  formatSchedules,
  instagramUrl,
  serializeJsonLd,
  truncateText,
  websiteUrl
} from './churchPage'

const church = {
  id: '1',
  name: 'Catedral da Reconciliação',
  slug: 'catedral-da-reconciliacao-recife-pe',
  jurisdictionId: 'j',
  jurisdiction: { id: 'j', slug: 'IECB', name: 'IECB', fullName: 'Igreja Episcopal Carismática do Brasil' },
  address: 'R. Exemplo, 499',
  city: 'Recife',
  state: 'PE',
  postalCode: '50000-000',
  latitude: -8.1,
  longitude: -34.9,
  schedules: [{ day: 'Domingo', time: '10h' }],
  pastors: [],
  socialMedia: { website: 'igreja.org.br', instagram: '@igreja' },
  createdAt: '2025-01-01',
  updatedAt: '2025-01-02'
} as unknown as Church

describe('endereço da página', () => {
  it('sai sempre em minúsculas', () => {
    expect(churchPath(church)).toBe('/igrejas/iecb/catedral-da-reconciliacao-recife-pe')
  })

  it('aguenta igreja sem jurisdição', () => {
    expect(churchPath({ slug: 'x' })).toBe('/igrejas/nao-especificado/x')
  })
})

describe('horários', () => {
  it.each([
    [{ day: 'Domingo', time: '10h' }, 'Domingo às 10h'],
    [{ day: 'Domingo:', time: '- 10h e 17h' }, 'Domingo: 10h e 17h'],
    [{ day: 'Célula', time: 'Quinta às 20h' }, 'Célula: Quinta às 20h'],
    [{ day: 'Domingo', time: '' }, 'Domingo'],
    [{ description: 'Quartas à noite' }, 'Quartas à noite'],
    ['Domingos às 9h', 'Domingos às 9h'],
    [null, '']
  ])('mostra %j como "%s"', (schedule, text) => {
    expect(formatSchedule(schedule as never)).toBe(text)
  })

  it('descarta os vazios', () => {
    expect(formatSchedules([{ day: '', time: '' }, { day: 'Domingo', time: '9h' }])).toEqual(['Domingo às 9h'])
    expect(formatSchedules(null)).toEqual([])
  })
})

describe('título e descrição', () => {
  it('diz que a igreja é anglicana quando o nome não diz', () => {
    expect(churchTitle(church)).toBe('Catedral da Reconciliação - Igreja anglicana em Recife, PE | Caminho Anglicano')
    expect(churchTitle({ ...church, name: 'Igreja Anglicana do Porto' })).toBe('Igreja Anglicana do Porto - Recife, PE | Caminho Anglicano')
  })

  it('traz endereço e horários', () => {
    expect(churchDescription(church)).toBe('Igreja anglicana em Recife, PE (IECB). R. Exemplo, 499. Cultos: Domingo às 10h.')
  })

  it('não passa do que o Google mostra nem corta no meio da palavra', () => {
    const text = churchDescription({ ...church, description: 'palavra '.repeat(60) })
    expect(text.length).toBeLessThanOrEqual(160)
    expect(text).toMatch(/palavra…$/)
    expect(truncateText('curto', 20)).toBe('curto')
  })
})

describe('dados estruturados', () => {
  it('descreve a igreja, com links completos', () => {
    const [data] = churchStructuredData(church)['@graph'] as Array<Record<string, unknown>>
    expect(data).toMatchObject({
      '@type': 'Church',
      name: 'Catedral da Reconciliação',
      url: 'https://caminhoanglicano.com.br/igrejas/iecb/catedral-da-reconciliacao-recife-pe',
      sameAs: ['https://igreja.org.br', 'https://www.instagram.com/igreja']
    })
  })

  it('omite o que não existe em vez de inventar', () => {
    const [data] = churchStructuredData({ ...church, latitude: NaN, socialMedia: {} })['@graph']
    expect(data).not.toHaveProperty('geo')
    expect(data).not.toHaveProperty('sameAs')
  })

  it('não deixa um texto cadastrado fechar a tag script', () => {
    const json = serializeJsonLd({ name: '</script><script>alert(1)' })
    expect(json).not.toContain('<')
    expect(JSON.parse(json).name).toBe('</script><script>alert(1)')
  })
})

describe('links', () => {
  it.each([
    ['@igreja', 'https://www.instagram.com/igreja'],
    ['https://instagram.com/igreja/?hl=pt', 'https://www.instagram.com/igreja'],
    ['', '']
  ])('instagram %s', (value, url) => {
    expect(instagramUrl(value)).toBe(url)
  })

  it('completa o endereço do site', () => {
    expect(websiteUrl('igreja.org.br')).toBe('https://igreja.org.br')
    expect(websiteUrl('http://igreja.org.br')).toBe('http://igreja.org.br')
    expect(websiteUrl(undefined)).toBe('')
  })
})
