import type { InboxItem, InboxKind, InboxPage, InboxStatus } from '../lib/types'

const PAGE = 40

/** A lista aberta na caixa. Fica viva enquanto a pessoa vai de um item a outro. */
const items = shallowRef<InboxItem[]>([])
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
function settle(id: string): string | null {
  const index = items.value.findIndex((item) => item.id === id)
  const { pending } = usePanel()
  const settled = items.value[index]
  if (status.value !== 'pending' || !settled) return null
  items.value = items.value.filter((item) => item.id !== id)
  total.value = Math.max(0, total.value - 1)
  pending.value = { ...pending.value, [settled.kind]: Math.max(0, pending.value[settled.kind] - 1) }
  return (items.value[index] ?? items.value[index - 1])?.id ?? null
}

export const useInbox = () => ({ items, total, kind, status, query, loading, problem, loaded, load, settle })
