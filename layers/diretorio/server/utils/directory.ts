import { createClient } from '@supabase/supabase-js'
import brazilianCities from '../../public/diretorio/cidades/BR.json'
import { cleanPayload } from '../../lib/clean'
import { sitemapUrls } from '../../lib/sitemap'
import type { CityRow, CountryPayload, CountrySummary } from '../../lib/types'

/**
 * Leitura do banco mundial. As tabelas ficam no schema `directory`, que a API do
 * Supabase não expõe: o servidor chama funções `directory_*`, liberadas só para a
 * chave de serviço (supabase/migrations/directory_api.sql).
 */
async function callDirectory<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const config = useRuntimeConfig()
  const supabase = createClient(config.public.supabaseUrl as string, config.supabaseServiceKey as string, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    console.error(`Error calling ${name}:`, error.message)
    throw createError({ statusCode: 503, message: 'Diretório indisponível' })
  }
  return data as T
}

const TEN_MINUTES = 600

/** O painel ainda grava nas tabelas antigas: antes de ler, copia o que mudou nelas. */
const refreshDirectory = defineCachedFunction(
  async () => {
    // Se a cópia falhar, os dados de antes continuam servindo.
    await callDirectory('directory_refresh').catch(() => null)
    return true
  },
  { name: 'directory-refresh', getKey: () => 'all', maxAge: TEN_MINUTES },
)

/**
 * Perfis ainda não conferidos (`proposed`) só aparecem na prévia. Em produção as
 * perguntas de doutrina ficam sem resposta até a revisão.
 */
export const showsDrafts = () => useRuntimeConfig().directoryDrafts

export const getCountries = defineCachedFunction(
  async () => {
    await refreshDirectory()
    return callDirectory<CountrySummary[]>('directory_countries')
  },
  { name: 'directory-countries', getKey: () => 'all', maxAge: TEN_MINUTES },
)

export const getCountry = defineCachedFunction(
  async (code: string): Promise<CountryPayload | null> => {
    await refreshDirectory()
    const payload = await callDirectory<CountryPayload | null>('directory_country', { p_code: code, p_drafts: showsDrafts() })
    return payload?.country ? cleanPayload(payload, code === 'BR' ? (brazilianCities as CityRow[]) : []) : null
  },
  { name: 'directory-country', getKey: (code: string) => `${code}-${showsDrafts()}`, maxAge: TEN_MINUTES },
)

/** Todas as páginas do diretório, para o sitemap. */
export async function allSitemapUrls() {
  const countries = await getCountries()
  const payloads = await Promise.all(countries.filter((country) => country.coverage > 1).map((country) => getCountry(country.code)))
  return sitemapUrls(
    countries,
    payloads.filter((payload) => payload !== null),
  )
}

/** País de uma igreja pelo slug, para links antigos ou que mudaram de lugar. */
export const findChurch = (slug: string) => callDirectory<{ slug: string; country: string } | null>('directory_find', { p_slug: slug })
