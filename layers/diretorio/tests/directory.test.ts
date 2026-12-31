import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COUNTRIES_FILE, pack, snapshotFile, type Snapshot } from '../lib/snapshot'
import type { CountrySummary } from '../lib/types'
import { brazil, countries } from './fixtures'

/** O que cada função do banco responde; `null` é o banco que não respondeu a tempo. */
const bank: Record<string, unknown> = {}
const calls: string[] = []
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc: async (name: string) => {
      calls.push(name)
      const data = bank[name] ?? null
      return { data, error: data ? null : { message: 'canceling statement due to statement timeout' } }
    },
  }),
}))

const withVersion = (version: string): CountrySummary[] => countries.map((country) => (country.code === 'BR' ? { ...country, version } : country))
const versionOf = (list: CountrySummary[]) => list.find(({ code }) => code === 'BR')?.version

const files: Record<string, Uint8Array> = {
  [COUNTRIES_FILE]: pack(withVersion('build')),
  [snapshotFile('BR')]: pack({ version: 'build', at: '2026-12-31T12:00:00.000Z', payload: brazil } satisfies Snapshot),
}
const corrected = { ...brazil, churches: [{ ...brazil.churches[0]!, name: 'Nome corrigido' }], gone: [] }

/** Cada teste começa com a memória da função vazia. */
const start = async () => {
  vi.resetModules()
  return import('../server/utils/directory')
}

beforeEach(() => {
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { supabaseUrl: 'https://banco.test' }, supabaseServiceKey: 'test' }))
  vi.stubGlobal('useStorage', () => ({ getItemRaw: async (file: string) => files[file] ?? null }))
  vi.stubGlobal('createError', ({ message, statusCode }: { message: string; statusCode: number }) => Object.assign(new Error(message), { statusCode }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  Object.assign(bank, { directory_countries: withVersion('build'), directory_country_changes: corrected, directory_refresh: {} })
  calls.length = 0
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('lista de países com o banco lento', () => {
  it('sem nenhuma leitura boa, sai a do build, até logo depois de uma correção', async () => {
    bank.directory_countries = null
    const { forgetDirectory, getCountries } = await start()
    expect(versionOf(await getCountries())).toBe('build')
    forgetDirectory()
    expect(versionOf(await getCountries())).toBe('build')
  })

  it('depois de uma leitura boa, sai ela, e não a do build', async () => {
    bank.directory_countries = withVersion('banco')
    const { forgetDirectory, getCountries } = await start()
    expect(versionOf(await getCountries())).toBe('banco')
    bank.directory_countries = null
    forgetDirectory()
    expect(versionOf(await getCountries())).toBe('banco')
  })
})

describe('país logo depois de uma correção', () => {
  it('sem a lista, pergunta ao banco o que mudou e mostra a correção', async () => {
    bank.directory_countries = null
    const { forgetDirectory, getCountry } = await start()
    forgetDirectory()
    expect((await getCountry('BR'))?.payload.churches.map(({ name }) => name)).toContain('Nome corrigido')
  })

  it('com a lista e a mesma versão, não busca mais nada', async () => {
    const { forgetDirectory, getCountry } = await start()
    forgetDirectory()
    expect((await getCountry('BR'))?.payload.churches).toHaveLength(brazil.churches.length)
    expect(calls).not.toContain('directory_country_changes')
  })

  it('sem resposta nenhuma do banco, falha em vez de guardar a página de antes da correção', async () => {
    Object.assign(bank, { directory_countries: null, directory_country_changes: null })
    const { forgetDirectory, getCountry } = await start()
    forgetDirectory()
    await expect(getCountry('BR')).rejects.toMatchObject({ statusCode: 503 })
  })
})
