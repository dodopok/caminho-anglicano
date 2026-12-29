import 'dotenv/config'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { cleanPayload } from '../lib/clean'
import { COUNTRIES_FILE, pack, snapshotFile, type Snapshot } from '../lib/snapshot'
import type { CityRow, CountryPayload, CountrySummary } from '../lib/types'

/**
 * Leva para o banco os dados que vivem no repositório (layers/diretorio/data) e copia
 * as igrejas do cadastro de hoje. Pode rodar quantas vezes quiser: só atualiza o que
 * veio daqui, e nunca o que foi corrigido no painel (`origin = 'panel'`).
 *
 * Roda antes de cada build da Vercel (vercel.json), mas só o de produção carrega: a
 * prévia de uma branch velha traria dados velhos de volta.
 */
const { VERCEL, VERCEL_ENV, NUXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env

if (VERCEL && VERCEL_ENV !== 'production') {
  console.log('Diretório: prévia, nada a carregar.')
  process.exit(0)
}
if (!NUXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Diretório: faltam NUXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_KEY.')
  process.exit(1)
}

const read = (name: string): unknown[] => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'))
const seed = {
  countries: read('paises'),
  regions: read('regioes'),
  organizations: [...read('jurisdicoes'), ...read('dioceses')],
  prayer_books: read('livros-de-oracao'),
  questions: read('perguntas'),
  churches: read('igrejas-portugal'),
}

const supabase = createClient(NUXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
const { data, error } = await supabase.rpc('directory_load', { p_seed: seed })
if (error) {
  console.error('Diretório: a carga falhou e nada mudou no banco.', error.message)
  process.exit(1)
}
console.log('Diretório carregado:', JSON.stringify(data))

/** Perfis que uma pessoa conferiu; os outros saem com o aviso "em revisão". */
const reviewed = Object.fromEntries(
  (seed.organizations as { slug: string; reviewed?: string }[]).filter((entry) => entry.reviewed).map((entry) => [entry.slug, entry.reviewed]),
)
const { data: profiles, error: reviewError } = await supabase.rpc('directory_load', { p_seed: { reviewed } })
if (reviewError) {
  console.error('Diretório: não deu para marcar os perfis conferidos.', reviewError.message)
  process.exit(1)
}
console.log('Perfis conferidos:', JSON.stringify(profiles))

/** Fichas da pesquisa, em lotes: o banco junta cada uma ao cadastro na hora de ler. */
const BATCH = 200
const valid = new Map<string, string[]>()
for (const file of readdirSync(new URL('../data/igrejas/', import.meta.url)).sort()) {
  const records = read(`igrejas/${file.replace(/\.json$/, '')}`)
  const total = { created: 0, matched: 0, skipped: [] as string[] }
  for (let start = 0; start < records.length; start += BATCH) {
    const { data: batch, error: failure } = await supabase.rpc('directory_load', { p_seed: { records: records.slice(start, start + BATCH) } })
    if (failure) {
      console.error(`Fichas de ${file}: o lote que começa em ${start} falhou.`, failure.message)
      process.exit(1)
    }
    total.created += batch.created
    total.matched += batch.matched
    total.skipped.push(...batch.skipped)
  }
  console.log(`Fichas de ${file}:`, JSON.stringify(total))
  for (const { country, slug } of records as { country: string; slug: string }[]) {
    if (!valid.has(country)) valid.set(country, [])
    valid.get(country)?.push(slug)
  }
}

/** O que a pesquisa tirou da lista (repetida, que não era igreja) sai do site também. */
for (const [country, slugs] of valid) {
  const { data: retired, error: failure } = await supabase.rpc('directory_load', { p_seed: { country, slugs } })
  if (failure) {
    console.error(`Fichas de ${country}: não deu para tirar as que saíram da lista.`, failure.message)
    process.exit(1)
  }
  console.log(`Fichas de ${country} que saíram da lista:`, JSON.stringify(retired))
}

/**
 * Cópia de cada país com igrejas, para o site não esperar o banco. A versão é lida antes dos
 * dados: se algo mudar no meio, ela não confere, e o site busca o que mudou desde `at`. A folga
 * de um minuto cobre uma gravação que tenha começado antes da cópia e terminado depois.
 */
async function readForCopy<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await supabase.rpc(name, args)
    if (!error && data) return data as T
    console.error(`Cópia: ${name} ${JSON.stringify(args)} falhou (tentativa ${attempt}).`, error?.message)
    // Sem a cópia, a Inglaterra levaria segundos para abrir: melhor não publicar.
    if (attempt === 4) process.exit(1)
    await new Promise((done) => setTimeout(done, attempt * 5000))
  }
}

const folder = new URL('../server/snapshots/', import.meta.url)
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder)
const at = new Date(Date.now() - 60_000).toISOString()
const countries = await readForCopy<CountrySummary[]>('directory_countries')
writeFileSync(new URL(COUNTRIES_FILE, folder), pack(countries))
const brazilianCities = JSON.parse(readFileSync(new URL('../public/diretorio/cidades/BR.json', import.meta.url), 'utf8')) as CityRow[]
for (const { code, version } of countries) {
  if (!version) continue
  const payload = await readForCopy<CountryPayload>('directory_country', { p_code: code, p_drafts: true })
  const file = pack({ version, at, payload: cleanPayload(payload, code === 'BR' ? brazilianCities : []) } satisfies Snapshot)
  writeFileSync(new URL(snapshotFile(code), folder), file)
  console.log(`Cópia de ${code}: ${Math.round(file.length / 1024)} KB`)
}
