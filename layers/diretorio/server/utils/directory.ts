import { createClient } from '@supabase/supabase-js'
import brazilianCities from '../../public/diretorio/cidades/BR.json'
import { cleanPayload } from '../../lib/clean'
import { sitemapUrls } from '../../lib/sitemap'
import { snapshotFile, unpackSnapshot, type Snapshot } from '../../lib/snapshot'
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

/**
 * Perfis ainda não conferidos (`proposed`) só aparecem na prévia. Em produção as
 * perguntas de doutrina ficam sem resposta até a revisão.
 */
export const showsDrafts = () => useRuntimeConfig().directoryDrafts

const TEN_MINUTES = 600_000

/** Na Vercel a função para assim que responde; isto pede que ela espere o trabalho acabar. */
function finishLater(work: Promise<unknown>) {
  const context = (globalThis as Record<symbol, unknown>)[Symbol.for('@vercel/request-context')] as
    { get?: () => { waitUntil?: (work: Promise<unknown>) => void } | undefined } | undefined
  context?.get?.()?.waitUntil?.(work)
}

/**
 * Guarda na memória da função por dez minutos; depois disso responde com o que tem e
 * busca o novo em seguida. O cache do Nitro refaria a leitura dos 5 MB dos Estados
 * Unidos a cada página, e o diretório montado (`fullDirectory`) se perderia junto.
 */
function remember<T>(load: (key: string) => Promise<T>) {
  const kept = new Map<string, { at: number; value: Promise<T> }>()
  const keep = (key: string, value: Promise<T>) => {
    const entry = { at: Date.now(), value }
    kept.set(key, entry)
    // Se falhar, o próximo pedido tenta de novo.
    value.catch(() => kept.get(key) === entry && kept.delete(key))
    return value
  }
  const read = (key = ''): Promise<T> => {
    const entry = kept.get(key)
    if (!entry) return keep(key, load(key))
    if (Date.now() - entry.at > TEN_MINUTES) {
      entry.at = Date.now()
      finishLater(
        load(key).then(
          (value) => keep(key, Promise.resolve(value)),
          () => null,
        ),
      )
    }
    return entry.value
  }
  return Object.assign(read, { clear: () => kept.clear() })
}

/**
 * O painel ainda grava nas tabelas antigas. A cópia do que mudou leva meio segundo:
 * roda depois da resposta e, se trouxe algo, o próximo pedido já lê de novo.
 */
let refreshedAt = 0
function refreshDirectory() {
  if (Date.now() - refreshedAt < TEN_MINUTES) return
  refreshedAt = Date.now()
  finishLater(
    callDirectory<{ changed?: number; gone?: number }>('directory_refresh').then(
      ({ changed, gone }) => {
        if (!changed && !gone) return
        getCountries.clear()
        getCountry.clear()
      },
      // Se a cópia falhar, os dados de antes continuam servindo.
      () => null,
    ),
  )
}

export const getCountries = remember(() => callDirectory<CountrySummary[]>('directory_countries'))

/** Cópia de um país grande, feita no build (`scripts/sincronizar.ts`). */
const readSnapshot = remember(async (code): Promise<Snapshot | null> => {
  const file = await useStorage('assets:diretorio')
    .getItemRaw<Uint8Array>(snapshotFile(code))
    .catch(() => null)
  return file ? unpackSnapshot(file) : null
})

export const getCountry = remember(async (code): Promise<CountryPayload | null> => {
  refreshDirectory()
  const start = Date.now()
  const version = (await getCountries()).find((country) => country.code === code)?.version
  const snapshot = version ? await readSnapshot(code) : null
  if (snapshot && snapshot.version === version && snapshot.drafts === showsDrafts()) {
    console.info(`Diretório ${code}: cópia do build em ${Date.now() - start} ms`)
    return snapshot.payload
  }
  const payload = await callDirectory<CountryPayload | null>('directory_country', { p_code: code, p_drafts: showsDrafts() })
  if (version) console.info(`Diretório ${code}: banco em ${Date.now() - start} ms`)
  return payload?.country ? cleanPayload(payload, code === 'BR' ? (brazilianCities as CityRow[]) : []) : null
})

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
