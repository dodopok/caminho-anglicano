import type { CountrySummary } from '../../diretorio/lib/types'
import type { InboxKind, InboxStatus, PanelCountry, PanelHome, Saved, Undone } from '../lib/types'

/* ---------- pedidos ao servidor ---------- */

export const problemOf = (error: unknown): string => {
  const { data, statusCode } = error as { data?: { message?: string }, statusCode?: number }
  return data?.message || (statusCode ? 'Algo deu errado. Tente de novo.' : 'Não consegui falar com o servidor. Confira a internet.')
}

/** `$fetch` sem o tipo das rotas, que com um endereço montado na hora estoura a verificação. */
const request = $fetch as <T>(url: string, options: object) => Promise<T>

/** Pedido ao painel, com a entrada da pessoa. Entrada vencida leva ao login e volta. */
export async function panelApi<T>(path: string, options: { method?: 'GET' | 'POST', body?: object, query?: Record<string, unknown>, signal?: AbortSignal, responseType?: 'blob', retry?: number } = {}): Promise<T> {
  const token = await panelToken()
  try {
    return await request<T>(`/api/admin/${path}`, { ...options, headers: { authorization: `Bearer ${token ?? ''}` } })
  }
  catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) {
      await usePanelAuth().leave()
      // Vários pedidos podem vencer juntos: só o primeiro guarda para onde voltar.
      const { path: here, fullPath } = useRouter().currentRoute.value
      if (here !== `${PANEL_PATH}/login`) await navigateTo({ path: `${PANEL_PATH}/login`, query: { volta: fullPath, venceu: '1' } })
    }
    throw error
  }
}

/** Lê algo e diz se está carregando ou o que deu errado. O pedido novo cancela o de antes. */
export function usePanelData<T>(read: (signal: AbortSignal) => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const loading = ref(true)
  const problem = ref('')
  let current: AbortController | null = null
  async function load() {
    current?.abort()
    const mine = (current = new AbortController())
    loading.value = true
    problem.value = ''
    try {
      const value = await read(mine.signal)
      if (!mine.signal.aborted) data.value = value
    }
    catch (error) {
      if (!mine.signal.aborted) problem.value = problemOf(error)
    }
    finally {
      if (!mine.signal.aborted) loading.value = false
    }
  }
  onBeforeUnmount(() => current?.abort())
  return { data, loading, problem, load }
}

/* ---------- avisos na tela ---------- */

export interface Toast {
  id: number
  text: string
  tone: 'done' | 'bad' | 'plain'
  busy?: boolean
  action?: { label: string, run: () => void }
  link?: { label: string, to: string }
}
const toasts = ref<Toast[]>([])
let lastToast = 0
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function dismiss(id: number) {
  clearTimeout(timers.get(id))
  toasts.value = toasts.value.filter((toast) => toast.id !== id)
}
function hold(id: number, ms: number) {
  clearTimeout(timers.get(id))
  timers.set(id, setTimeout(() => dismiss(id), ms))
}
function notify(text: string, options: Partial<Omit<Toast, 'id' | 'text'>> = {}): number {
  const id = ++lastToast
  toasts.value = [...toasts.value.slice(-2), { id, text, tone: 'done', ...options }]
  hold(id, options.busy ? 60_000 : options.action || options.link ? 9_000 : 4_500)
  return id
}
function amend(id: number, change: Partial<Toast>) {
  if (!toasts.value.some((toast) => toast.id === id)) return
  toasts.value = toasts.value.map((toast) => (toast.id === id ? { ...toast, ...change } : toast))
  hold(id, 9_000)
}

/* ---------- pergunta antes do que não tem volta fácil ---------- */

export interface Question { title: string, text?: string, yes: string, no?: string, danger?: boolean, answer: (yes: boolean) => void }
const question = shallowRef<Question | null>(null)
const ask = (options: Omit<Question, 'answer'>) =>
  new Promise<boolean>((done) => {
    question.value = { ...options, answer: (yes) => { question.value = null; done(yes) } }
  })

/* ---------- o que todas as telas usam ---------- */

const pending = ref<Record<InboxKind, number>>({ report: 0, church: 0, message: 0 })
const pendingTotal = computed(() => pending.value.report + pending.value.church + pending.value.message)
const home = shallowRef<PanelHome | null>(null)
async function loadHome() {
  home.value = await panelApi<PanelHome>('home')
  const { report, church, message } = home.value.pending
  pending.value = { report, church, message }
}

const once = <T>(read: (key: string) => Promise<T>) => {
  const kept = new Map<string, Promise<T>>()
  return (key = '') => {
    const known = kept.get(key)
    if (known) return known
    const value = read(key)
    kept.set(key, value)
    value.catch(() => kept.delete(key))
    return value
  }
}
const countries = once(() => panelApi<CountrySummary[]>('countries'))
let countryCache = once((code) => panelApi<PanelCountry>(`country/${code}`))
/** Depois de corrigir as posições de uma jurisdição, o país precisa ser lido de novo. */
const forgetCountries = () => (countryCache = once((code) => panelApi<PanelCountry>(`country/${code}`)))

/** Muda quando algo foi desfeito: quem mostra listas lê de novo. */
const undone = shallowRef<{ at: number, result: Undone } | null>(null)
async function undo(event: number) {
  const id = notify('Desfazendo…', { tone: 'plain', busy: true })
  try {
    const result = await panelApi<Undone>('undo', { method: 'POST', body: { event } })
    undone.value = { at: Date.now(), result }
    if (result.kind === 'profile') forgetCountries()
    amend(id, { text: 'Desfeito. Tudo voltou a ser como era.', tone: 'done', busy: false })
    void loadHome().catch(() => null)
    if (result.church) void refresh(result.church.country, result.church.slug).catch(() => null)
    return result
  }
  catch (error) {
    amend(id, { text: problemOf(error), tone: 'bad', busy: false })
    return null
  }
}

const refresh = (country: string, slug: string) => panelApi<{ refreshed: number, total: number, url: string }>('refresh', { method: 'POST', body: { country, slug } })

/** Depois de publicar: oferece desfazer e conta quando a página nova já está no ar. */
async function published(saved: Saved, text = 'Publicado') {
  const { church, event } = saved
  const action = { label: 'Desfazer', run: () => void undo(event) }
  const id = notify(`${text}. Atualizando a página no site…`, { busy: true, action })
  void loadHome().catch(() => null)
  try {
    const { refreshed, url } = await refresh(church.country, church.slug)
    if (!refreshed) throw new Error('nenhuma página refeita')
    amend(id, { text: `${text}. A página já está atualizada.`, busy: false, link: church.status === 'unknown' ? undefined : { label: 'Ver', to: url } })
  }
  catch {
    amend(id, { text: `${text}. A atualização automática ocorre no primeiro acesso após o cache de 24 horas expirar.`, busy: false })
  }
}

export const usePanel = () => ({
  toasts: readonly(toasts), notify, amend, dismiss,
  question: shallowReadonly(question), ask,
  pending, pendingTotal, home, loadHome,
  countries, country: (code: string) => countryCache(code), forgetCountries,
  undone, undo, published, refresh,
})

/* ---------- textos de tempo ---------- */

const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
/** "há 2 horas", "ontem". */
export function ago(at: string, now = Date.now()): string {
  const minutes = Math.round((Date.parse(at) - now) / 60_000)
  if (minutes > -1) return 'agora há pouco'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), 'hour')
  const days = Math.round(minutes / 1440)
  if (days > -30) return relative.format(days, 'day')
  return new Date(at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })
}
export const exactTime = (at: string) => new Date(at).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })
export const today = () => new Date().toLocaleDateString('en-CA')
export const count = (value: number) => value.toLocaleString('pt-BR')

export const STATUS_TEXT: Record<InboxStatus, string> = { pending: 'Pendente', approved: 'Resolvido', rejected: 'Descartado' }
