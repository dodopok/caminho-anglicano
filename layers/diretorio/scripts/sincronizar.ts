import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

/**
 * Leva para o banco os dados que vivem no repositório (layers/diretorio/data) e copia
 * as igrejas do cadastro de hoje. Pode rodar quantas vezes quiser: só atualiza o que
 * veio daqui, e nunca o que foi corrigido no painel (`origin = 'panel'`).
 *
 * Roda antes de cada build da Vercel (vercel.json). Prévias de outras branches não
 * carregam nada: uma branch velha traria dados velhos de volta.
 */
const { VERCEL, VERCEL_ENV, VERCEL_GIT_COMMIT_REF, NUXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env

/** Branch em que o site novo está em teste; depois do lançamento, só produção carrega. */
const TEST_BRANCH = 'novo-site'

if (VERCEL && VERCEL_ENV !== 'production' && VERCEL_GIT_COMMIT_REF !== TEST_BRANCH) {
  console.log('Diretório: prévia de outra branch, nada a carregar.')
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
