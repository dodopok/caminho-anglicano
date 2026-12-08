import { describe, expect, it } from 'vitest'
import {
  daySurfaces,
  daysShown,
  firstDaySurface,
  firstKind,
  hasDays,
  kindOfSurface,
  kindRows,
  reachedRate,
  rowsOf,
  sent,
  sharedContent,
  sharedSaints,
  sharesBy,
  shareTotals,
  topChoice
} from './usageShares'
import type { UsageShareRow } from '../types/usage'

const row = (event: string, values: Partial<UsageShareRow>, count: number): UsageShareRow => ({
  event,
  share_surface: null,
  share_option: null,
  share_format: null,
  share_style: null,
  share_method: null,
  share_result: null,
  date_relation: null,
  ...values,
  count,
  user_days: count
})

const ROWS = [
  row('share_sheet_opened', { share_surface: 'saint', share_option: 'saint_classic', date_relation: 'past' }, 4),
  row('share_sheet_opened', { share_surface: 'saint', share_option: 'saint_classic', date_relation: 'today' }, 10),
  row('share_option_changed', { share_surface: 'saint', share_option: 'saint_window', share_format: 'story' }, 7),
  row('share_performed', { share_surface: 'saint', share_option: 'saint_window', share_format: 'story', share_result: 'shared' }, 5),
  row('share_performed', { share_surface: 'saint', share_option: 'saint_window', share_format: 'story', share_result: 'saved' }, 2),
  row('share_performed', { share_surface: 'saint', share_option: 'saint_text', share_format: 'feed', share_result: 'dismissed' }, 3),
  row('share_sheet_opened', { share_surface: 'readings', share_option: 'readings' }, 6),
  row('share_performed', { share_surface: 'readings', share_option: 'readings', share_format: 'feed', share_result: 'copied' }, 1)
]

describe('compartilhamentos', () => {
  it('adds the events up, with shared and saved apart', () => {
    const totals = shareTotals(ROWS)

    expect(totals).toEqual({ opened: 20, changed: 7, performed: 11, shared: 5, saved: 2 })
    expect(sent(totals)).toBe(7)
    expect(reachedRate(totals)).toBeCloseTo(0.35)
    expect(reachedRate(shareTotals([]))).toBeNull()
  })

  it('splits by sheet, card and format, most sent first', () => {
    const surfaces = sharesBy(ROWS, 'share_surface')
    expect(surfaces.map(line => [line.label, line.opened, line.shared, line.saved])).toEqual([
      ['Santo do dia', 14, 5, 2],
      ['Leituras', 6, 0, 0]
    ])
    expect(sharesBy(ROWS, 'share_option').map(line => line.label)).toEqual(['Janela', 'Com texto', 'Leituras', 'Clássico'])
    // A sheet opened has no format: it is not counted as one.
    expect(sharesBy(ROWS, 'share_format').map(line => [line.label, line.opened, line.performed])).toEqual([['Story', 0, 7], ['Feed', 0, 4]])
  })

  it('keeps only one sheet when asked', () => {
    expect(shareTotals(rowsOf(ROWS, 'readings')).opened).toBe(6)
    expect(rowsOf(ROWS, null)).toHaveLength(ROWS.length)
  })

  it('names the card and format that leave the sheet most', () => {
    expect(topChoice(ROWS)).toEqual({ option: 'saint_window', format: 'story', label: 'Janela em story', count: 7 })
    expect(topChoice(rowsOf(ROWS, 'readings'))).toBeNull()
  })

  it('orders the days shown as the calendar does, from the sheets opened', () => {
    expect(daysShown(ROWS).map(line => [line.label, line.opened])).toEqual([['Hoje', 10], ['Um dia passado', 4]])
    expect(hasDays(ROWS)).toBe(true)
    expect(hasDays(rowsOf(ROWS, 'readings'))).toBe(false)
  })

  it('lists only saints in the saints list', () => {
    const line = { content_slug: 'x', title: null, opened: 1, performed: 0, shared: 0, saved: 0 }
    expect(sharedSaints([{ ...line, content_kind: 'saint' }, { ...line, content_kind: 'season' }, { ...line, content_kind: null }])).toHaveLength(1)
  })

  describe('what the card carries', () => {
    const line = (content_kind: string | null, content_slug: string) =>
      ({ content_kind, content_slug, title: null, opened: 1, performed: 0, shared: 0, saved: 0 })
    const CONTENT = [line('saint', 'santo-andre'), line('commemoration', 'hilda'), line('passage', 'joao-3'), line('passage', 'salmos-23'), line('season', 'season-advent'), line('rosary', 'creio-em-ti-henriqueta-lisboa'), line(null, 'x')]

    it('lists one kind at a time, commemorations with the saints', () => {
      expect(sharedContent(CONTENT, 'saint').map(item => item.content_slug)).toEqual(['santo-andre', 'hilda'])
      expect(sharedContent(CONTENT, 'passage').map(item => item.content_slug)).toEqual(['joao-3', 'salmos-23'])
      expect(sharedContent(CONTENT, 'season').map(item => item.content_slug)).toEqual(['season-advent'])
      expect(sharedContent(CONTENT, 'rosary').map(item => item.content_slug)).toEqual(['creio-em-ti-henriqueta-lisboa'])
    })

    it('opens on the first kind with lines, the saints otherwise (an API with saints only)', () => {
      expect(firstKind(CONTENT)).toBe('saint')
      expect(firstKind([line('season', 'season-advent')])).toBe('season')
      expect(firstKind([line('rosary', 'traditional-anglican-rosary')])).toBe('rosary')
      expect(firstKind([])).toBe('saint')
    })

    it('finds the cards of each kind, the readings sheet carrying a verse and a season card', () => {
      const rows = [
        row('share_sheet_opened', { share_surface: 'verse_selection', share_option: 'verse' }, 1),
        row('share_performed', { share_surface: 'readings', share_option: 'verse' }, 2),
        row('share_performed', { share_surface: 'readings', share_option: 'season' }, 3),
        row('share_sheet_opened', { share_surface: 'season', share_option: 'season' }, 4),
        row('share_sheet_opened', { share_surface: 'readings', share_option: 'readings' }, 5)
      ]
      expect(kindRows(rows, 'passage').map(item => item.count)).toEqual([1, 2])
      expect(kindRows(rows, 'season').map(item => item.count)).toEqual([3, 4])
      expect(kindRows(rows, 'saint')).toEqual([])
      expect(kindRows(rows, 'rosary')).toEqual([])
      expect([kindOfSurface('verse_selection'), kindOfSurface('season'), kindOfSurface('readings'), kindOfSurface(null)]).toEqual(['passage', 'season', null, null])
    })

    it('finds the rosary sheet\'s cards, which carry a rosary and no day', () => {
      const rows = [
        row('share_sheet_opened', { share_surface: 'rosary', share_option: 'rosary' }, 6),
        row('share_performed', { share_surface: 'rosary', share_option: 'rosary', share_format: 'story', share_result: 'shared' }, 2),
        row('share_sheet_opened', { share_surface: 'saint', share_option: 'saint_classic', date_relation: 'today' }, 4)
      ]
      expect(kindRows(rows, 'rosary').map(item => item.count)).toEqual([6, 2])
      expect(kindRows(rows, 'passage')).toEqual([])
      expect(kindOfSurface('rosary')).toBe('rosary')
      expect(sharesBy(rows, 'share_surface').map(item => item.label)).toEqual(['Rosário', 'Santo do dia'])
      expect(sharesBy(rows, 'share_option').map(item => item.label)).toContain('Rosário')
      // The rosary sheet shows no day: picking it above keeps a sheet that does.
      expect(daySurfaces(rows)).toEqual(['saint'])
      expect(firstDaySurface(rows, 'rosary')).toBe('saint')
    })
  })

  describe('the day per sheet', () => {
    const DAY_ROWS = [
      ...ROWS,
      row('share_sheet_opened', { share_surface: 'season', share_option: 'season', date_relation: 'future' }, 3),
      row('share_sheet_opened', { share_surface: 'streak', share_option: 'streak_vitral' }, 9)
    ]

    it('offers the sheets that show a day and had rows, in a fixed order', () => {
      expect(daySurfaces(DAY_ROWS)).toEqual(['saint', 'readings', 'season'])
      expect(daySurfaces([])).toEqual(['saint'])
    })

    it('follows the sheet picked above, else the first that already says the day', () => {
      expect(firstDaySurface(DAY_ROWS, 'season')).toBe('season')
      expect(firstDaySurface(DAY_ROWS, 'streak')).toBe('saint')
      const older = DAY_ROWS.map(item => item.share_surface === 'saint' ? { ...item, date_relation: null } : item)
      expect(firstDaySurface(older, null)).toBe('season')
      expect(daysShown(rowsOf(DAY_ROWS, 'season')).map(item => [item.label, item.opened])).toEqual([['Um dia futuro', 3]])
    })
  })
})
