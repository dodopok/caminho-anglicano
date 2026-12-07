import { describe, expect, it } from 'vitest'
import { daysShown, hasDays, reachedRate, rowsOf, sent, sharedSaints, sharesBy, shareTotals, topChoice } from './usageShares'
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
})
