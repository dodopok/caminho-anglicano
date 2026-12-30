import type { SupabaseClient } from '@supabase/supabase-js'

export const PANEL_PATH = '/portal-do-douglas'

/** Um cliente só, carregado quando o painel abre: o visitante do site nunca o baixa. */
let client: Promise<SupabaseClient> | undefined
function connect() {
  const { supabaseUrl, supabaseAnonKey } = useRuntimeConfig().public
  return (client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(supabaseUrl as string, supabaseAnonKey as string)))
}

export async function panelToken(): Promise<string | null> {
  const { data } = await (await connect()).auth.getSession()
  return data.session?.access_token ?? null
}

/** Conta conferida pelo servidor nesta visita. */
const account = ref('')

interface Entry { ok: boolean, reason?: 'out' | 'denied' | 'offline' }

/** Pergunta ao servidor se quem está aqui é quem administra. */
async function confirm(): Promise<Entry> {
  if (account.value) return { ok: true }
  const token = await panelToken()
  if (!token) return { ok: false, reason: 'out' }
  try {
    account.value = (await $fetch<{ email: string }>('/api/admin/session', { headers: { authorization: `Bearer ${token}` } })).email
    return { ok: true }
  }
  catch (error) {
    const status = (error as { statusCode?: number }).statusCode
    return { ok: false, reason: status === 401 ? 'out' : status === 403 ? 'denied' : 'offline' }
  }
}

async function leave() {
  account.value = ''
  // Só neste aparelho: não derruba quem entrou em outro.
  await (await connect()).auth.signOut({ scope: 'local' }).catch(() => null)
}

const DENIED = 'Esta conta não tem acesso ao painel.'
const OFFLINE = 'Não consegui falar com o servidor. Confira a internet e tente de novo.'

/** Devolve o que deu errado, ou vazio. */
async function enter(email: string, password: string): Promise<string> {
  try {
    const { error } = await (await connect()).auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      if (error.code === 'invalid_credentials' || error.status === 400) return 'E-mail ou senha não conferem.'
      if (error.status === 429) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
      return OFFLINE
    }
  }
  catch {
    return OFFLINE
  }
  const entry = await confirm()
  if (entry.ok) return ''
  if (entry.reason === 'offline') return OFFLINE
  await leave()
  return DENIED
}

export const usePanelAuth = () => ({ account: readonly(account), confirm, enter, leave })
