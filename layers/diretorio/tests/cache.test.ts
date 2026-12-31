import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDirectory } from '../lib/directory'
import { LANGUAGES } from '../lib/languages'
import { bookFor } from '../lib/ordo'
import { buildPage, compactChurchPage } from '../lib/page'
import { seoFor } from '../lib/seo'
import { brazil, church, countries } from './fixtures'
import { churchTargets, refreshChurch, scheduleChurchRefresh } from '../../admin/server/utils/churchRefresh'
import { REFRESH_HEADER, refreshToken } from '../lib/refresh'
import type { H3Event } from 'h3'

const sites = { pt: 'https://pt.test', en: 'https://en.test', es: 'https://en.test' }
const record = church()
const saved = { country: 'BR', record, slug: record.slug, status: 'open' } as const
const route = { view: 'church', slug: record.slug, organization: record.organization } as const

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('ficha em cache', () => {
  for (const lang of LANGUAGES) {
    it(`preserva a ficha, as vizinhas, o livro e os horários em ${lang}, sem data de geração`, () => {
      const books = ['first', 'other'].map((code) => ({ code, names: { pt: code, en: code, es: code }, language: 'pt' }))
      const page = buildPage(route, { countries, payload: { ...brazil, books }, lang })!
      const compact = compactChurchPage(page, lang)
      const directory = createDirectory(compact.payload, lang, compact.totals)
      const original = createDirectory(page.payload, lang, page.totals)
      expect(compact.payload.churches[0]).toEqual(page.payload.churches[0])
      expect(directory.items.map((item) => item.slug)).toEqual(original.items.map((item) => item.slug))
      expect(compact.payload.books.map((book) => book.code)).toEqual(['first'])
      expect(bookFor(directory, 'iab')).toEqual(bookFor(original, 'iab'))
      expect(JSON.stringify(compact).length).toBeLessThan(JSON.stringify(page).length)
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01'))
      const before = seoFor(page, { directory: original, lang, origin: sites[lang] })
      vi.setSystemTime(new Date('2026-02-01'))
      expect(seoFor(compact, { directory, lang, origin: sites[lang] })).toEqual(before)
      expect(JSON.stringify(before.jsonLd)).toContain('"startTime":"10:00"')
      expect(JSON.stringify(before.jsonLd)).not.toContain('"startDate"')
    })
  }
  it('não altera listas', () => {
    const home = buildPage({ view: 'home' }, { countries, payload: brazil, lang: 'pt' })!
    expect(compactChurchPage(home, 'pt')).toBe(home)
  })
})

describe('revalidação após editar o diretório', () => {
  it('inclui os endereços antigos só quando a jurisdição mudou', () => {
    const normal = churchTargets(sites, brazil.country, saved, 'iab')
    expect(normal).toHaveLength(8)
    expect(normal).toContain(`https://pt.test/igrejas/iab/${record.slug}`)
    expect(normal).toContain(`https://en.test/api/diretorio/pagina/en/brazil/iab/${record.slug}`)
    const moved = churchTargets(sites, brazil.country, saved, 'outra')
    expect(moved).toHaveLength(14)
    expect(moved).toContain(`https://en.test/churches/brazil/outra/${record.slug}`)
    expect(moved).toContain(`https://en.test/iglesias/brasil/outra/${record.slug}`)
  })

  it('revalida no servidor em produção e registra falhas parciais', async () => {
    const waitUntil = vi.fn()
    const event = { waitUntil } as unknown as H3Event
    vi.stubEnv('VERCEL_ENV', 'preview')
    scheduleChurchRefresh(event, saved)
    expect(waitUntil).not.toHaveBeenCalled()
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubGlobal('useRuntimeConfig', () => ({ supabaseServiceKey: 'test', public: { directorySites: sites } }))
    vi.stubGlobal('callPanel', async () => [brazil.country])
    const raw = vi.fn().mockResolvedValue({ status: 200 }).mockResolvedValueOnce({ status: 401 }).mockRejectedValueOnce(new Error())
    vi.stubGlobal('$fetch', { raw })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    scheduleChurchRefresh(event, saved)
    expect(waitUntil).toHaveBeenCalledOnce()
    await waitUntil.mock.calls[0]![0]
    expect(raw).toHaveBeenCalledTimes(8)
    expect(raw.mock.calls[0]![1]).toMatchObject({ redirect: 'manual', headers: { [REFRESH_HEADER]: refreshToken('test') } })
    expect(warn).toHaveBeenCalledOnce()
    expect(warn.mock.calls[0]![1]).toHaveLength(2)
    expect(await refreshChurch(event, saved)).toMatchObject({ refreshed: 8, total: 8 })
  })
})
