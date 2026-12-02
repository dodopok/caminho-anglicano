import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPortalQuery, providePortalQuery, type PortalQuery } from '../../composables/usePortalQuery'
import { OrdoApiError } from '../../types/dashboard'
import type { RosaryWeek, RosaryWeeklyResponse } from '../../types/rosaryWeekly'

const api = {
  fetchRosaryWeekly: vi.fn(),
  setRosaryWeek: vi.fn(),
  clearRosaryWeek: vi.fn()
}

vi.mock('../../composables/useOrdoApi', () => ({ useOrdoApi: () => api }))

const { default: RosaryWeekly } = await import('./RosaryWeekly.vue')

const week = (weekStart: string, weekEnd: string, overrides: Partial<RosaryWeek> = {}): RosaryWeek => ({
  week_start: weekStart,
  week_end: weekEnd,
  calendar_slug: 'the-angelus',
  override_slug: null,
  slug: 'the-angelus',
  source: 'calendar',
  title: 'O Angelus',
  usage: null,
  ...overrides
})

const response = (): RosaryWeeklyResponse => ({
  current_week_start: '2026-11-22',
  weeks: [
    week('2026-11-15', '2026-11-21', { calendar_slug: 'celtic-prayer', slug: 'celtic-prayer', title: 'Rosário de uma Oração Celta', usage: { sessions: 9, people_days: 7 } }),
    week('2026-11-22', '2026-11-28', { usage: { sessions: 4, people_days: 3 } }),
    week('2026-11-29', '2026-12-05', { calendar_slug: '1-domingo-do-advento', slug: '1-domingo-do-advento', title: '1º Domingo do Advento' }),
    week('2026-12-13', '2026-12-19', {
      calendar_slug: '3-domingo-do-advento',
      override_slug: 'julian-of-norwich',
      slug: 'julian-of-norwich',
      source: 'override',
      title: 'Rosário de Juliana de Norwich'
    })
  ],
  choices: [
    { slug: 'julian-of-norwich', title: 'Rosário de Juliana de Norwich', category: 'Santos' },
    { slug: '1-domingo-do-advento', title: '1º Domingo do Advento', category: 'Estações' },
    { slug: '3-domingo-do-advento', title: '3º Domingo do Advento', category: 'Estações' },
    { slug: 'compline', title: 'Completas', category: 'Noite' }
  ]
})

const mountAt = async (url: Record<string, string> = {}) => {
  let query: PortalQuery | null = null
  const Page = defineComponent({
    setup () {
      // The router keeps what the store writes, as the real page's does.
      let current = { ...url }
      query = providePortalQuery(createPortalQuery({ read: () => current, write: next => { current = next } }))
      return () => h(RosaryWeekly)
    }
  })
  const wrapper = mount(Page, { attachTo: document.body })
  await flushPromises()
  return { wrapper, query: query! }
}

const row = (wrapper: Awaited<ReturnType<typeof mountAt>>['wrapper'], weekStart: string) => wrapper.find(`[data-week="${weekStart}"]`)
const button = (scope: ReturnType<typeof row>, label: string) => scope.findAll('button').find(item => item.text() === label)

beforeEach(() => {
  vi.clearAllMocks()
  api.fetchRosaryWeekly.mockResolvedValue(response())
  api.setRosaryWeek.mockImplementation(async (weekStart: string, slug: string) => ({
    ...response().weeks.find(item => item.week_start === weekStart)!,
    override_slug: slug,
    slug,
    source: 'override',
    title: null
  }))
  api.clearRosaryWeek.mockResolvedValue(undefined)
})

describe('RosaryWeekly', () => {
  it('lists the weeks with their rosary, where it came from and how much it was prayed', async () => {
    const { wrapper } = await mountAt()

    const current = row(wrapper, '2026-11-22')
    expect(current.attributes('aria-current')).toBe('date')
    expect(current.text()).toContain('Esta semana')
    expect(current.text()).toContain('22 nov – 28 nov')
    expect(current.text()).toContain('4 orações começadas · 3 pessoas-dia')
    expect(current.text()).toContain('Calendário')

    const chosen = row(wrapper, '2026-12-13')
    expect(chosen.text()).toContain('Escolhida à mão')
    expect(chosen.text()).toContain('Pelo calendário seria 3º Domingo do Advento.')
    expect(row(wrapper, '2026-11-29').text()).toContain('Ainda não começou')
  })

  it('lets a week that is over only be read', async () => {
    const { wrapper } = await mountAt()

    const past = row(wrapper, '2026-11-15')
    expect(past.text()).toContain('9 orações começadas')
    expect(button(past, 'Trocar')).toBeUndefined()
    expect(button(row(wrapper, '2026-11-22'), 'Trocar')).toBeDefined()
  })

  it('picks another rosary for a week, keeps the open week in the URL and offers Desfazer', async () => {
    const { wrapper, query } = await mountAt()

    await button(row(wrapper, '2026-11-29'), 'Trocar')!.trigger('click')
    expect(query.values.value.semana).toBe('2026-11-29')

    await wrapper.find('[data-weekly-picker] input').setValue('noite')
    const option = wrapper.findAll('[data-weekly-picker] button').find(item => item.text().includes('Completas'))!
    await option.trigger('click')
    await flushPromises()

    expect(api.setRosaryWeek).toHaveBeenCalledWith('2026-11-29', 'compline')
    expect(row(wrapper, '2026-11-29').text()).toContain('Completas')
    expect(row(wrapper, '2026-11-29').text()).toContain('Escolhida à mão')
    expect(query.values.value.semana).toBeUndefined()
    expect(wrapper.find('[data-weekly-notice]').text()).toContain('29 nov – 5 dez: Completas, escolhida à mão.')

    await wrapper.findAll('[data-weekly-notice] button').find(item => item.text() === 'Desfazer')!.trigger('click')
    await flushPromises()

    expect(api.clearRosaryWeek).toHaveBeenCalledWith('2026-11-29')
    expect(row(wrapper, '2026-11-29').text()).toContain('1º Domingo do Advento')
    expect(row(wrapper, '2026-11-29').text()).toContain('Calendário')
  })

  it('gives a week back to the calendar, and Desfazer restores the choice', async () => {
    const { wrapper } = await mountAt()

    await button(row(wrapper, '2026-12-13'), 'Voltar ao calendário')!.trigger('click')
    await flushPromises()

    expect(api.clearRosaryWeek).toHaveBeenCalledWith('2026-12-13')
    expect(row(wrapper, '2026-12-13').text()).toContain('3º Domingo do Advento')
    expect(row(wrapper, '2026-12-13').text()).toContain('Calendário')

    await wrapper.findAll('[data-weekly-notice] button').find(item => item.text() === 'Desfazer')!.trigger('click')
    await flushPromises()

    expect(api.setRosaryWeek).toHaveBeenCalledWith('2026-12-13', 'julian-of-norwich')
  })

  it('reopens the picker of the week in the URL after a reload', async () => {
    const { wrapper } = await mountAt({ aba: 'operacao', vista: 'semana', semana: '2026-12-13' })

    expect(row(wrapper, '2026-12-13').find('[data-weekly-picker]').exists()).toBe(true)
  })

  it('says "em breve" while the API has no such report', async () => {
    api.fetchRosaryWeekly.mockRejectedValue(new OrdoApiError('Not found', 404))
    const { wrapper } = await mountAt()

    expect(wrapper.text()).toContain('Em breve')
    expect(wrapper.text()).toContain('o app e o site escolhem sozinhos pelo calendário')
  })

  it('shows what the API said when a choice is refused', async () => {
    api.setRosaryWeek.mockRejectedValue(new OrdoApiError('Essa semana já passou.', 422, { code: 'WEEK_IN_PAST' }))
    const { wrapper } = await mountAt({ semana: '2026-11-22' })

    await wrapper.findAll('[data-weekly-picker] button').find(item => item.text().includes('Completas'))!.trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Essa semana já passou.')
  })
})
