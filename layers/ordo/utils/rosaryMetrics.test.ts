import { describe, expect, it } from 'vitest'
import {
  DURATION_BUCKETS,
  KIND_LABELS,
  PROGRESS_BUCKETS,
  bucketItems,
  completionPercent,
  hourPoints,
  labelledItems,
  minutesText,
  nothingPrayed,
  peakOf,
  rankingRows,
  totalTimeText,
  weekdayPoints
} from './rosaryMetrics'
import type { RosaryTopLine } from '../types/rosaryMetrics'

const line = (overrides: Partial<RosaryTopLine>): RosaryTopLine => ({
  rosary_kind: 'catalog',
  rosary_slug: 'traditional-anglican-rosary',
  title: 'Rosário Anglicano Tradicional',
  sessions: 10,
  completed: 8,
  people: 4,
  minutes: 120,
  avg_minutes: 12,
  ...overrides
})

describe('rosários orados', () => {
  it('works the completion out from the counts, never from a rate it would have to guess the scale of', () => {
    expect(completionPercent({ sessions: 200, completed: 144, people: 1, minutes: 0, avg_minutes: null, median_minutes: null, per_person: null, completion_rate: 0.72 })).toBe(72)
    expect(completionPercent({ sessions: 0, completed: 0, people: 0, minutes: 0, avg_minutes: null, median_minutes: null, per_person: null })).toBeNull()
    expect(completionPercent(null)).toBeNull()
  })

  it('is empty when nobody prayed, or the API sent no totals', () => {
    expect(nothingPrayed({ totals: { sessions: 0, completed: 0, people: 0, minutes: 0, avg_minutes: null, median_minutes: null, per_person: null } })).toBe(true)
    expect(nothingPrayed(null)).toBe(true)
    expect(nothingPrayed({ totals: { sessions: 3, completed: 1, people: 2, minutes: 30, avg_minutes: 10, median_minutes: 9, per_person: 1.5 } })).toBe(false)
  })

  it('says minutes in words a person reads', () => {
    expect(minutesText(0.4)).toBe('menos de 1 min')
    expect(minutesText(9.6)).toBe('9,6 min')
    expect(minutesText(12.4)).toBe('12 min')
    expect(minutesText(95)).toBe('1 h 35 min')
    expect(minutesText(null)).toBe('—')
    expect(totalTimeText(120)).toBe('120 min')
    expect(totalTimeText(74400)).toBe('1.240 h')
  })

  it('ranks the rosaries most prayed first, the community ones tagged, the private ones last and nameless', () => {
    const rows = rankingRows([
      line({ rosary_kind: 'custom', rosary_slug: null, title: null, sessions: 90, completed: 50, people: 40 }),
      line({ rosary_slug: 'compline', title: 'Completas', sessions: 30 }),
      line({ sessions: 60, completed: 48 }),
      line({ rosary_kind: 'custom', rosary_slug: 'pela-paroquia', title: 'Pela minha paróquia', published_custom: true, sessions: 40 })
    ], 220)

    expect(rows.map(row => row.label)).toEqual([
      'Rosário Anglicano Tradicional',
      'Pela minha paróquia',
      'Completas',
      'Rosários personalizados (privados)'
    ])
    expect(rows[1].community).toBe(true)
    expect(rows[0].community).toBe(false)
    expect(rows[3]).toMatchObject({ private: true, community: false, sessions: 90 })
    expect(rows[3].note).toContain('sem o nome')
    expect(rows[0].completion).toBe(80)
    expect(rows[0].share).toBeCloseTo(60 / 220)
  })

  it('names a catalogue rosary from its slug when the API had no title', () => {
    const [row] = rankingRows([line({ title: null, rosary_slug: 'oracao-da-serenidade' })], 10)
    expect(row.label).toBe('Oracao da serenidade')
    expect(row.private).toBe(false)
  })

  it('keeps the buckets in their order, a missing one as zero', () => {
    const progress = bucketItems([{ bucket: '100', sessions: 70 }, { bucket: '0-25', sessions: 5 }], PROGRESS_BUCKETS)
    expect(progress.map(item => [item.key, item.value])).toEqual([['0-25', 5], ['25-50', 0], ['50-75', 0], ['75-99', 0], ['100', 70]])
    expect(bucketItems(null, DURATION_BUCKETS)).toHaveLength(5)
  })

  it('labels a breakdown biggest first and drops the empty lines', () => {
    const items = labelledItems([{ rosary_kind: 'custom', sessions: 10 }, { rosary_kind: 'catalog', sessions: 90 }, { rosary_kind: 'other', sessions: 0 }], 'rosary_kind', KIND_LABELS)
    expect(items.map(item => item.label)).toEqual(['Do acervo', 'Criados pela pessoa'])
  })

  it('draws every hour and every weekday, Sunday first, and finds the peak', () => {
    const hours = hourPoints([{ hour: 20, sessions: 9 }, { hour: 7, sessions: 12 }])
    expect(hours).toHaveLength(24)
    expect(peakOf(hours)?.title).toBe('Das 7h às 8h')
    const days = weekdayPoints([{ weekday: 0, sessions: 19 }, { weekday: 3, sessions: 4 }])
    expect(days.map(day => day.tick)).toEqual(['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'])
    expect(days[0].strong).toBe(true)
    expect(peakOf(days)?.title).toBe('Domingo')
    expect(peakOf(hourPoints([]))).toBeNull()
  })
})
