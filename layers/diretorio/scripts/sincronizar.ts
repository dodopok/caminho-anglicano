import 'dotenv/config'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { addPresence, severalCountries, type PresenceIndex } from '../lib/abroad'
import { cleanPayload } from '../lib/clean'
import { fillSpanish } from '../lib/languages'
import { splitCountry } from '../lib/dataset'
import { COUNTRIES_FILE, idsFile, pack, PRESENCE_FILE, shardFile, snapshotFile, type Snapshot } from '../lib/snapshot'
import type { CityRow, CountryPayload, CountrySummary } from '../lib/types'
import { takeTurn } from './turn'

/**
 * Leva para o banco os dados que vivem no repositório (layers/diretorio/data), copia as
 * igrejas do cadastro de hoje e grava a cópia de cada país que o site publica. Pode rodar
 * quantas vezes quiser: só atualiza o que veio daqui, e nunca o que foi corrigido no painel
 * (`origin = 'panel'`).
 *
 * Roda antes de cada build da Vercel (vercel.json). Só o de produção carrega o banco: a
 * prévia de uma branch velha traria dados velhos de volta. A prévia só lê, para ter as
 * mesmas cópias que a produção. Uma publicação espera a outra terminar (`turn.ts`).
 */
const { VERCEL, VERCEL_ENV, NUXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_KEY, DIRETORIO_CARGA } = process.env

if (!NUXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Diretório: faltam NUXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_KEY.')
  process.exit(1)
}

const supabase = createClient(NUXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
const read = (name: string): unknown[] => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'))

/** Hora do commit, em segundos: diz qual de duas publicações é a mais nova. */
function commitTime(): number {
  try {
    return Number(execFileSync('git', ['log', '-1', '--format=%ct'], { encoding: 'utf8' })) || 0
  } catch {
    return 0
  }
}

const turn = await takeTurn((args) => supabase.rpc('directory_turn', args), process.env.VERCEL_DEPLOYMENT_ID ?? randomUUID()).catch((error: Error) => {
  console.error('Diretório: nada foi carregado,', error.message)
  process.exit(1)
})
const commit = commitTime()

if (VERCEL && VERCEL_ENV !== 'production') console.log('Diretório: prévia, nada a carregar.')
else if (commit && commit < turn.loaded && DIRETORIO_CARGA !== 'tudo')
  console.log('Diretório: os dados de um commit mais novo já estão no banco, nada a carregar.')
else {
  await turn.loading(commit)
  await load()
}

/**
 * As fichas já carregadas ficam anotadas na pasta que a Vercel guarda de um build para o
 * outro: arquivo que não mudou desde a última carga não é enviado de novo. São 25 mil fichas,
 * e quase todo build não muda nenhuma. Sem a anotação (ou com `DIRETORIO_CARGA=tudo`), vai tudo.
 */
function loadedBefore() {
  const file = new URL('../../../node_modules/.cache/diretorio/fichas.json', import.meta.url)
  const digest = (text: string) => createHash('sha1').update(text).digest('hex')
  let known: Record<string, string> = {}
  try {
    const kept = JSON.parse(readFileSync(file, 'utf8')) as { database: string; files: Record<string, string> }
    if (kept.database === digest(NUXT_PUBLIC_SUPABASE_URL!) && DIRETORIO_CARGA !== 'tudo') known = kept.files
  } catch {
    // Primeira carga nesta máquina.
  }
  return {
    has: (name: string, text: string) => known[name] === digest(text),
    add(name: string, text: string) {
      known[name] = digest(text)
      try {
        mkdirSync(new URL('.', file), { recursive: true })
        writeFileSync(file, JSON.stringify({ database: digest(NUXT_PUBLIC_SUPABASE_URL!), files: known }))
      } catch {
        // Sem onde anotar, o próximo build carrega tudo de novo.
      }
    },
  }
}

async function load() {
  const seed = {
    countries: read('paises'),
    regions: read('regioes'),
    organizations: [...read('jurisdicoes'), ...read('dioceses')],
    prayer_books: read('livros-de-oracao'),
    questions: read('perguntas'),
  }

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
  const loaded = loadedBefore()
  const valid = new Map<string, string[]>()
  let same = 0
  for (const file of readdirSync(new URL('../data/igrejas/', import.meta.url)).sort()) {
    const text = readFileSync(new URL(`../data/igrejas/${file}`, import.meta.url), 'utf8')
    const records = JSON.parse(text) as { country: string; slug: string }[]
    for (const { country, slug } of records) {
      if (!valid.has(country)) valid.set(country, [])
      valid.get(country)?.push(slug)
    }
    if (loaded.has(file, text)) {
      same++
      continue
    }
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
    loaded.add(file, text)
  }
  if (same) console.log(`Fichas: ${same} arquivos iguais aos da última carga, não enviados.`)

  /** O que a pesquisa tirou da lista (repetida, que não era igreja) sai do site também. */
  for (const [country, slugs] of valid) {
    const list = slugs.join('\n')
    if (loaded.has(`lista de ${country}`, list)) continue
    const { data: retired, error: failure } = await supabase.rpc('directory_load', { p_seed: { country, slugs } })
    if (failure) {
      console.error(`Fichas de ${country}: não deu para tirar as que saíram da lista.`, failure.message)
      process.exit(1)
    }
    console.log(`Fichas de ${country} que saíram da lista:`, JSON.stringify(retired))
    loaded.add(`lista de ${country}`, list)
  }
}

/**
 * Cópia de cada país, para o site não esperar o banco: o pequeno num arquivo só, o grande em
 * índice e partes (`lib/dataset.ts`). A versão é lida antes dos dados: se algo mudar no meio,
 * ela não confere, e o site busca o que mudou desde `at`. A folga de um minuto cobre uma
 * gravação que tenha começado antes da cópia e terminado depois.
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
const write = (file: string, value: unknown) => {
  const packed = pack(value)
  const target = new URL(file, folder)
  mkdirSync(new URL('.', target), { recursive: true })
  writeFileSync(target, packed)
  return packed.length
}

const at = new Date(Date.now() - 60_000).toISOString()
const countries = fillSpanish(await readForCopy<CountrySummary[]>('directory_countries'), 'en')
write(COUNTRIES_FILE, countries)
const brazilianCities = JSON.parse(readFileSync(new URL('../public/diretorio/cidades/BR.json', import.meta.url), 'utf8')) as CityRow[]

const presence: PresenceIndex = {}

async function copyCountry({ code, version }: CountrySummary) {
  const payload = cleanPayload(await readForCopy<CountryPayload>('directory_country', { p_code: code, p_drafts: true }), code === 'BR' ? brazilianCities : [])
  addPresence(presence, payload)
  const { index, shards } = splitCountry(payload)
  let size = write(snapshotFile(code), { version, at, payload: index } satisfies Snapshot)
  for (const [shard, churches] of shards) size += write(shardFile(code, shard), churches)
  if (shards.size)
    size += write(
      idsFile(code),
      payload.churches.map(({ id }) => id),
    )
  if (payload.churches.length) console.log(`Cópia de ${code}: ${Math.round(size / 1024)} KB${shards.size ? ` em ${shards.size} partes` : ''}`)
}

// Os países com igrejas, um por vez, que são os que pesam no banco; os outros, de quatro em quatro.
const [large, small] = [countries.filter(({ version }) => version), countries.filter(({ version }) => !version)]
for (const country of large) await copyCountry(country)
for (let start = 0; start < small.length; start += 4) await Promise.all(small.slice(start, start + 4).map(copyCountry))
write(PRESENCE_FILE, severalCountries(presence))
console.log(`Cópias: ${countries.length} países.`)
await turn.release()
