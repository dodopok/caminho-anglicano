import { describe, expect, it } from 'vitest'
import type { RosaryWeek } from '../types/rosaryWeekly'
import { backToCalendar, filterChoices, isCurrentWeek, isEditableWeek, titleFor, usageLabel, weekRangeLabel } from './rosaryWeekly'

const week = (overrides: Partial<RosaryWeek> = {}): RosaryWeek => ({
  week_start: '2026-12-13',
  week_end: '2026-12-19',
  calendar_slug: '3-domingo-do-advento',
  override_slug: 'julian-of-norwich',
  slug: 'julian-of-norwich',
  source: 'override',
  title: 'Rosário de Juliana de Norwich',
  usage: null,
  ...overrides
})

const choices = [
  { slug: 'julian-of-norwich', title: 'Rosário de Juliana de Norwich', category: 'Santos' },
  { slug: '3-domingo-do-advento', title: '3º Domingo do Advento', category: 'Estações' },
  { slug: 'compline', title: 'Completas', category: 'Noite' }
]

describe('weekRangeLabel', () => {
  it('reads the dates as calendar dates, with no time zone', () => {
    expect(weekRangeLabel({ week_start: '2026-11-29', week_end: '2026-12-05' })).toBe('29 nov – 5 dez')
  })

  it('names the years only when the week crosses into a new one', () => {
    expect(weekRangeLabel({ week_start: '2026-12-27', week_end: '2027-01-02' })).toBe('27 dez 2026 – 2 jan 2027')
  })
})

describe('which weeks can change', () => {
  it('lets the current week and the ones to come change, never one that is over', () => {
    expect(isEditableWeek({ week_start: '2026-11-22' }, '2026-11-22')).toBe(true)
    expect(isEditableWeek({ week_start: '2026-11-29' }, '2026-11-22')).toBe(true)
    expect(isEditableWeek({ week_start: '2026-11-15' }, '2026-11-22')).toBe(false)
    expect(isCurrentWeek({ week_start: '2026-11-22' }, '2026-11-22')).toBe(true)
  })
})

describe('backToCalendar', () => {
  it('puts the calendar rosary back in force, named from the catalogue', () => {
    expect(backToCalendar(week(), choices)).toMatchObject({
      override_slug: null,
      slug: '3-domingo-do-advento',
      source: 'calendar',
      title: '3º Domingo do Advento'
    })
  })
})

describe('titleFor', () => {
  it('falls back to the API title, then to the slug read as words', () => {
    expect(titleFor('compline', choices)).toBe('Completas')
    expect(titleFor('nao-existe', [], 'Título da API')).toBe('Título da API')
    expect(titleFor('1-domingo-do-advento', [])).toBe('1 domingo do advento')
  })
})

describe('filterChoices', () => {
  it('finds by name without accents, by category, and leaves the current rosary out', () => {
    expect(filterChoices(choices, 'estacoes').map(choice => choice.slug)).toEqual(['3-domingo-do-advento'])
    expect(filterChoices(choices, 'NOITE').map(choice => choice.slug)).toEqual(['compline'])
    expect(filterChoices(choices, '', 'julian-of-norwich').map(choice => choice.slug)).toEqual(['3-domingo-do-advento', 'compline'])
  })
})

describe('usageLabel', () => {
  it('says how much the week was prayed, in the singular when it is one', () => {
    expect(usageLabel({ usage: { sessions: 11, people_days: 9 } })).toBe('11 orações começadas · 9 pessoas-dia')
    expect(usageLabel({ usage: { sessions: 1, people_days: 1 } })).toBe('1 oração começada · 1 pessoa-dia')
    expect(usageLabel({ usage: null })).toBeNull()
  })
})
