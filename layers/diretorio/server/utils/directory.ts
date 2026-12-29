import { createClient } from '@supabase/supabase-js'
import brazilianCities from '../../public/diretorio/cidades/BR.json'
import { hasManyChurches } from '../../lib/brief'
import { cleanPayload } from '../../lib/clean'
import { sitemapUrls } from '../../lib/sitemap'
import { applyChanges, copyWhenSlow, COUNTRIES_FILE, snapshotFile, unpack, type CountryChanges, type Snapshot } from '../../lib/snapshot'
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

const TEN_MINUTES = 600_000

/** Na Vercel a função para assim que responde; isto pede que ela espere o trabalho acabar. */
function finishLater(work: Promise<unknown>) {
  const context = (globalThis as Record<symbol, unknown>)[Symbol.for('@vercel/request-context')] as
    { get?: () => { waitUntil?: (work: Promise<unknown>) => void } | undefined } | undefined
  context?.get?.()?.waitUntil?.(work)
}

const orCopy = copyWhenSlow()

/**
 * Guarda na memória da função por dez minutos; depois disso responde com o que tem e
 * busca o novo em seguida. O cache do Nitro refaria a leitura dos 14 MB da Inglaterra a
 * cada página, e o diretório montado (`fullDirectory`) se perderia junto.
 *
 * Na primeira leitura, `copy` dá o que mostrar se `load` demorar ou falhar; o que chegar
 * depois entra na memória.
 */
function remember<T>(load: (key: string) => Promise<T>, { copy, forever = false }: { copy?: (key: string) => Promise<T | null>; forever?: boolean } = {}) {
  const kept = new Map<string, { at: number; value: Promise<T> }>()
  const keep = (key: string, value: Promise<T>) => {
    const entry = { at: Date.now(), value }
    kept.set(key, entry)
    // Se falhar, o próximo pedido tenta de novo.
    value.catch(() => kept.get(key) === entry && kept.delete(key))
    return value
  }
  const first = async (key: string): Promise<T> => {
    const fresh = load(key)
    if (!copy) return fresh
    finishLater(fresh.catch(() => null))
    const ready = await copy(key)
    return ready === null ? fresh : orCopy(fresh, ready, (value) => void keep(key, Promise.resolve(value)))
  }
  const read = (key = ''): Promise<T> => {
    const entry = kept.get(key)
    if (!entry) return keep(key, first(key))
    if (!forever && Date.now() - entry.at > TEN_MINUTES) {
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
        latest = null
        getCountries.clear()
        getCountry.clear()
      },
      // Se a cópia falhar, os dados de antes continuam servindo.
      () => null,
    ),
  )
}

/** Arquivo gravado no build por `scripts/sincronizar.ts`; na prévia e no teste local ele pode faltar. */
const readFile = remember(
  async (file): Promise<unknown> => {
    const packed = await useStorage('assets:diretorio')
      .getItemRaw<Uint8Array>(file)
      .catch(() => null)
    return packed ? unpack(packed) : null
  },
  { forever: true },
)
const readSnapshot = (code: string) => readFile(snapshotFile(code)) as Promise<Snapshot | null>

/** A lista de países como está agora no banco; os pedidos do mesmo minuto dividem uma leitura. */
let latest: { at: number; value: Promise<CountrySummary[]> } | null = null
function countriesNow() {
  if (latest && Date.now() - latest.at < 60_000) return latest.value
  const entry = { at: Date.now(), value: callDirectory<CountrySummary[]>('directory_countries') }
  entry.value.catch(() => latest === entry && (latest = null))
  latest = entry
  return entry.value
}
export const getCountries = remember(countriesNow, { copy: () => readFile(COUNTRIES_FILE) as Promise<CountrySummary[] | null> })

const cleaned = <T extends CountryPayload>(payload: T) => cleanPayload(payload, payload.country.code === 'BR' ? (brazilianCities as CityRow[]) : []) as T

/** O país como está agora no banco, lendo dele o mínimo. */
async function countryNow(code: string): Promise<CountryPayload | null> {
  const start = Date.now()
  const log = (from: string) => console.info(`Diretório ${code}: ${from} em ${Date.now() - start} ms`)
  const countries = countriesNow()
  const copy = await readSnapshot(code)
  if (copy) {
    if ((await countries).find((country) => country.code === code)?.version === copy.version) return copy.payload
    const changes = await callDirectory<CountryChanges>('directory_country_changes', { p_code: code, p_since: copy.at })
    log(`cópia do build e ${changes.churches.length + changes.gone.length} igrejas do banco`)
    return applyChanges(copy.payload, cleaned(changes))
  }
  // `p_drafts` traz também os perfis ainda não conferidos, que saem com o aviso "em revisão".
  const payload = await callDirectory<CountryPayload | null>('directory_country', { p_code: code, p_drafts: true })
  if (payload && hasManyChurches(payload)) log('banco, sem cópia,')
  return payload?.country ? cleaned(payload) : null
}

export const getCountry = remember(
  (code) => {
    refreshDirectory()
    return countryNow(code)
  },
  { copy: async (code) => (await readSnapshot(code))?.payload ?? null },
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
