import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { OrdoApiError } from '../../types/dashboard'
import type { RosaryMetricsResponse, RosaryTotals } from '../../types/rosaryMetrics'

const api = { fetchRosaryMetrics: vi.fn() }
vi.mock('../../composables/useOrdoApi', () => ({ useOrdoApi: () => api }))

const { default: RosaryPrayed } = await import('./RosaryPrayed.vue')

const period = { preset: '30d' as const, start: '2026-10-28', end: '2026-11-26' }

const totals = (sessions: number): RosaryTotals => ({
  sessions,
  completed: Math.round(sessions * 0.72),
  completion_rate: 0.72,
  people: Math.round(sessions / 3.4),
  minutes: sessions * 12,
  avg_minutes: 12.4,
  median_minutes: 11,
  per_person: 3.4
})

const metrics = (): RosaryMetricsResponse => ({
  period: { start_date: period.start, end_date: period.end, days: 30 },
  totals: totals(1200),
  previous: totals(1000),
  by_day: [{ date: '2026-11-22', sessions: 60 }, { date: '2026-11-23', sessions: 40 }],
  top_rosaries: [
    { rosary_kind: 'custom', rosary_slug: null, title: null, sessions: 130, completed: 80, people: 60, minutes: 1990, avg_minutes: 15.3 },
    { rosary_kind: 'catalog', rosary_slug: 'traditional-anglican-rosary', title: 'Rosário Anglicano Tradicional', sessions: 250, completed: 195, people: 70, minutes: 2800, avg_minutes: 11.2 },
    { rosary_kind: 'custom', rosary_slug: 'pela-paroquia', title: 'Rosário pela minha paróquia', published_custom: true, sessions: 48, completed: 40, people: 13, minutes: 680, avg_minutes: 14.2 }
  ],
  by_kind: [{ rosary_kind: 'catalog', sessions: 1020 }, { rosary_kind: 'custom', sessions: 180 }],
  by_source: [{ source: 'app', sessions: 1000 }, { source: 'web', sessions: 140 }, { source: 'car', sessions: 60 }],
  by_hour: [{ hour: 7, sessions: 140 }, { hour: 21, sessions: 120 }],
  by_weekday: [{ weekday: 0, sessions: 230 }],
  progress: [{ bucket: '100', sessions: 860 }],
  durations: [{ bucket: '10-20', sessions: 440 }],
  end_reasons: [{ end_reason: 'completed', sessions: 860 }, { end_reason: 'closed', sessions: 200 }]
})

const render = async () => {
  const wrapper = mount(RosaryPrayed, { props: { period, monthly: false } })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  api.fetchRosaryMetrics.mockReset()
})

describe('Prática › Rosários', () => {
  it('reads the period with the window before it', async () => {
    api.fetchRosaryMetrics.mockResolvedValue(metrics())
    await render()
    expect(api.fetchRosaryMetrics).toHaveBeenCalledWith({ start_date: '2026-10-28', end_date: '2026-11-26' })
  })

  it('shows the totals, against the period before', async () => {
    api.fetchRosaryMetrics.mockResolvedValue(metrics())
    const text = (await render()).text()
    expect(text).toContain('Rosários orados')
    expect(text).toContain('1.200')
    expect(text).toContain('+20%')
    expect(text).toContain('72%')
    expect(text).toContain('12 min')
  })

  it('ranks the rosaries, tags the published custom one and keeps the private ones nameless, last', async () => {
    api.fetchRosaryMetrics.mockResolvedValue(metrics())
    const wrapper = await render()
    const names = wrapper.findAll('table.op-rank tbody tr').map(row => row.find('.op-rank__name').text())
    expect(names[0]).toContain('Rosário Anglicano Tradicional')
    expect(names[1]).toContain('Rosário pela minha paróquia')
    expect(names[1]).toContain('da comunidade')
    expect(names[2]).toContain('Rosários personalizados (privados)')
    expect(wrapper.find('table.op-rank tbody tr:last-child').classes()).toContain('is-private')
  })

  it('names the busiest hour and day', async () => {
    api.fetchRosaryMetrics.mockResolvedValue(metrics())
    const text = (await render()).text()
    expect(text).toContain('O pico é das 7h às 8h')
    expect(text).toContain('Domingo é o dia de mais rosários')
  })

  it('says the API does not have the report yet when it answers 404', async () => {
    api.fetchRosaryMetrics.mockRejectedValue(new OrdoApiError('Not found', 404))
    const wrapper = await render()
    expect(wrapper.text()).toContain('ainda não estão nesta API')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('waits for the app when nobody prayed yet', async () => {
    api.fetchRosaryMetrics.mockResolvedValue({ ...metrics(), totals: totals(0), previous: null, by_day: [], top_rosaries: [] })
    const wrapper = await render()
    expect(wrapper.text()).toContain('Sem dados ainda')
    expect(wrapper.text()).toContain('versão do app que os registra')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('shows an error it can retry', async () => {
    api.fetchRosaryMetrics.mockRejectedValueOnce(new OrdoApiError('Falhou', 500)).mockResolvedValue(metrics())
    const wrapper = await render()
    expect(wrapper.text()).toContain('Não foi possível ler os rosários orados')
    await wrapper.find('.op-state--error button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Rosário Anglicano Tradicional')
  })

  it('reads again when the refresh button bumps the key', async () => {
    api.fetchRosaryMetrics.mockResolvedValue(metrics())
    const wrapper = await render()
    await wrapper.setProps({ reloadKey: 1 })
    await flushPromises()
    expect(api.fetchRosaryMetrics).toHaveBeenCalledTimes(2)
  })
})
