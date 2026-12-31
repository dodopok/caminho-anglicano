import { rowsOf } from '../lib/group'
import type { InboxItem, InboxKind, InboxPage, InboxStatus } from '../lib/types'

const PAGE = 40

/** A lista aberta na caixa. Fica viva enquanto a pessoa vai de um item a outro. */
const items = shallowRef<InboxItem[]>([])
/** Os avisos da mesma igreja numa linha só. */
const rows = computed(() => rowsOf(items.value))
const total = ref(0)
const kind = ref<InboxKind | null>(null)
const status = ref<InboxStatus>('pending')
const query = ref('')
const loading = ref(false)
const problem = ref('')
const loaded = ref(false)
let current: AbortController | null = null

async function load({ more = false, quiet = false } = {}) {
  current?.abort()
  const mine = (current = new AbortController())
  loading.value = !quiet
  problem.value = ''
  try {
    const page = await panelApi<InboxPage>('inbox', {
      query: { kind: kind.value ?? undefined, status: status.value, q: query.value.trim() || undefined, offset: more ? items.value.length : 0, limit: PAGE },
      signal: mine.signal,
    })
    if (mine.signal.aborted) return
    items.value = more ? [...items.value, ...page.items] : page.items
    total.value = page.total
    const { pending } = usePanel()
    pending.value = { report: 0, church: 0, message: 0, ...page.counts }
    loaded.value = true
  }
  catch (error) {
    if (!mine.signal.aborted) problem.value = problemOf(error)
  }
  finally {
    if (!mine.signal.aborted) loading.value = false
  }
}

/** Tira o que foi resolvido da lista de pendentes e diz qual abrir em seguida. */
function settle(ids: string[]): string | null {
  const { pending } = usePanel()
  const settled = items.value.filter((item) => ids.includes(item.id))
  if (status.value !== 'pending' || !settled.length) return null
  const index = rows.value.findIndex((row) => row.items.includes(settled[0]!))
  items.value = items.value.filter((item) => !ids.includes(item.id))
  total.value = Math.max(0, total.value - settled.length)
  const left = { ...pending.value }
  for (const { kind } of settled) left[kind] = Math.max(0, left[kind] - 1)
  pending.value = left
  // O que ficou da mesma igreja continua na mesma linha, e é o próximo.
  return (rows.value[index] ?? rows.value[index - 1])?.id ?? null
}

export const useInbox = () => ({ items, rows, total, kind, status, query, loading, problem, loaded, load, settle })
