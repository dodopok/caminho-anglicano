import { spawn } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { fileURLToPath } from 'node:url'
import { cnefeReader, createPostalTable, readGeoNames, type PostalCounts, type PostalTable } from './postal-table'

/**
 * Refaz as tabelas de códigos postais de `public/diretorio/codigos-postais`.
 *
 *   pnpm diretorio:codigos-postais          todas
 *   pnpm diretorio:codigos-postais US GB    só estas
 *
 * Roda à mão, quando se quer dados novos, e o resultado vai para o repositório: o site e o build
 * nunca dependem de outro servidor estar no ar. Precisa do `unzip`, que o macOS e o Linux já têm.
 *
 * O Brasil sai do CNEFE, o cadastro de endereços do Censo 2022 (IBGE): o GeoNames só tem um CEP por
 * município. São uns 4 GB, lidos um estado por vez; cada um é apagado depois de somado, e o que já
 * foi somado fica guardado: se parar no meio, é só rodar de novo.
 */
const GEONAMES = 'https://download.geonames.org/export/zip/'
const CNEFE = 'https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/UF/'
const STATES =
  '11_RO 12_AC 13_AM 14_RR 15_PA 16_AP 17_TO 21_MA 22_PI 23_CE 24_RN 25_PB 26_PE 27_AL 28_SE 29_BA 31_MG 32_ES 33_RJ 35_SP 41_PR 42_SC 43_RS 50_MS 51_MT 52_GO 53_DF'.split(' ')

/** Tabela → o país que dá o formato e os arquivos do GeoNames que entram nela. */
const TABLES: Record<string, { country: string; files: string[] }> = {
  BR: { country: 'BR', files: [] },
  US: { country: 'US', files: ['US.zip', 'PR.zip', 'VI.zip'] },
  // O código inteiro, para saber o setor: o arquivo comum só tem o distrito.
  GB: { country: 'ENG', files: ['GB_full.csv.zip', 'IM.zip', 'JE.zip', 'GG.zip'] },
  ...Object.fromEntries(
    ['CA', 'IE', 'AU', 'NZ', 'ZA', 'MX', 'MY', 'SG', 'JP', 'KR', 'DE', 'ES', 'FR', 'IT', 'AT', 'BE', 'CH', 'NL'].map((code) => [
      code,
      { country: code, files: [`${code}.zip`] },
    ]),
  ),
}

const CACHE = fileURLToPath(new URL('../../../node_modules/.cache/diretorio/codigos-postais/', import.meta.url))
const TARGET = fileURLToPath(new URL('../public/diretorio/codigos-postais/', import.meta.url))

async function download(url: string, folder: string): Promise<string> {
  const file = folder + url.split('/').at(-1)
  if (existsSync(file)) return file
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${url} respondeu ${response.status}`)
  // Com outro nome até terminar: um arquivo pela metade nunca passa por inteiro.
  await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(`${file}.parte`))
  renameSync(`${file}.parte`, file)
  return file
}

/** As linhas do que está no zip, sem abrir tudo na memória. */
async function* linesOf(zip: string): AsyncGenerator<string> {
  const unzip = spawn('unzip', ['-p', zip], { stdio: ['ignore', 'pipe', 'inherit'] })
  const ended = new Promise<void>((done, fail) => {
    unzip.on('error', fail)
    unzip.on('close', (code) => (code ? fail(new Error(`unzip ${zip} terminou com ${code}`)) : done()))
  })
  // O erro aparece no `await` do fim; sem isto, o Node pararia antes dele.
  ended.catch(() => {})
  yield* createInterface({ input: unzip.stdout, crlfDelay: Infinity })
  await ended
}

const total = (read: number, skipped: number) => `${read.toLocaleString('pt-BR')} linhas, ${skipped.toLocaleString('pt-BR')} sem código ou sem ponto`

async function addGeoNames(table: PostalTable, name: string, folder: string) {
  let [read, skipped] = [0, 0]
  for await (const line of linesOf(await download(GEONAMES + name, folder))) {
    const row = readGeoNames(line)
    read++
    if (!row || !table.add(...row)) skipped++
  }
  if (skipped === read) throw new Error(`${name}: nenhuma linha serviu`)
  console.log(`  ${name}: ${total(read, skipped)}`)
}

async function addState(table: PostalTable, state: string, folder: string) {
  const kept = `${folder}${state}.json`
  if (!existsSync(kept)) {
    const zip = await download(`${CNEFE}${state}.zip`, folder)
    const own = createPostalTable('BR')
    let read: ReturnType<typeof cnefeReader> | undefined
    let [lines, skipped] = [0, 0]
    for await (const line of linesOf(zip)) {
      if (!read) read = cnefeReader(line)
      else if (line) {
        lines++
        if (!own.add(...read(line))) skipped++
      }
    }
    if (!lines || skipped > lines / 10) throw new Error(`${state}: ${total(lines, skipped)}. O formato do CNEFE mudou?`)
    writeFileSync(`${kept}.parte`, JSON.stringify(own.counts()))
    renameSync(`${kept}.parte`, kept)
    rmSync(zip)
    console.log(`  ${state}: ${total(lines, skipped)}`)
  }
  table.merge(JSON.parse(readFileSync(kept, 'utf8')) as PostalCounts)
}

function write(name: string, table: PostalTable) {
  const folder = `${TARGET}${name}/`
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  let codes = 0
  const files = table.files()
  for (const [first, rows] of files) {
    codes += rows.length
    // Um código por linha: a próxima atualização mostra no diff só o que mudou.
    writeFileSync(`${folder}${first}.json`, `[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`)
  }
  console.log(`${name}: ${codes.toLocaleString('pt-BR')} códigos em ${files.size} arquivos`)
}

const wanted = process.argv.slice(2).map((name) => name.toUpperCase())
const unknown = wanted.filter((name) => !TABLES[name])
if (unknown.length) {
  console.error(`Não há tabela para ${unknown.join(', ')}. As que existem: ${Object.keys(TABLES).join(', ')}.`)
  process.exit(1)
}
for (const [name, { country, files }] of Object.entries(TABLES)) {
  if (wanted.length && !wanted.includes(name)) continue
  const folder = `${CACHE}${name}/`
  mkdirSync(folder, { recursive: true })
  const table = createPostalTable(country)
  if (name === 'BR') for (const state of STATES) await addState(table, state, folder)
  for (const file of files) await addGeoNames(table, file, folder)
  write(name, table)
  // Pronta a tabela, o que foi baixado sai: da próxima vez vêm os dados novos.
  rmSync(folder, { recursive: true })
}
