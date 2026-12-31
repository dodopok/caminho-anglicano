<script setup lang="ts">
import { KINDS } from '../../lib/labels'
import { rowText } from '../../lib/group'
import type { InboxKind, InboxStatus } from '../../lib/types'

useHead({ title: 'Caixa de entrada' })
const { items, rows, total, kind, status, query, loading, problem, loaded, load } = useInbox()
const { pending, pendingTotal, undone } = usePanel()
const route = useRoute()
const openId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))

const KIND_KEYS = Object.keys(KINDS) as InboxKind[]
const fromQuery = () => {
  const { tipo, situacao } = route.query
  if (tipo !== undefined || !openId.value) kind.value = KIND_KEYS.find((key) => key === tipo) ?? null
  if (situacao !== undefined || !openId.value) status.value = (['approved', 'rejected'] as const).find((key) => key === situacao) ?? 'pending'
}
fromQuery()
onMounted(() => load())
const link = (change: { tipo?: InboxKind | null, situacao?: InboxStatus }) => {
  const next = { tipo: kind.value, situacao: status.value, ...change }
  return { path: `${PANEL_PATH}/caixa`, query: { ...(next.tipo && { tipo: next.tipo }), ...(next.situacao !== 'pending' && { situacao: next.situacao }) } }
}
watch(() => [route.query.tipo, route.query.situacao, openId.value], ([, , id], [, , before]) => {
  if (id !== before) return
  fromQuery()
  items.value = []
  void load()
})
watch(undone, () => void load({ quiet: true }))
let timer: ReturnType<typeof setTimeout>
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => load({ quiet: true }), 250)
})
onBeforeUnmount(() => clearTimeout(timer))

// No computador, a primeira já abre ao lado da lista.
const wide = ref(false)
onMounted(() => {
  const media = matchMedia('(min-width: 1080px)')
  const update = () => (wide.value = media.matches)
  update()
  media.addEventListener('change', update)
  onBeforeUnmount(() => media.removeEventListener('change', update))
})
watch([wide, items, openId, loading], () => {
  if (wide.value && !openId.value && !loading.value && items.value.length && route.path.startsWith(`${PANEL_PATH}/caixa`)) void navigateTo({ path: `${PANEL_PATH}/caixa/${rows.value[0]!.id}` }, { replace: true })
})

const list = useTemplateRef<HTMLElement>('list')
function step(by: number) {
  const index = rows.value.findIndex((row) => row.items.some((item) => item.id === openId.value))
  const next = rows.value[index + by]
  if (!next) return
  void navigateTo(`${PANEL_PATH}/caixa/${next.id}`, { replace: Boolean(openId.value) })
  void nextTick(() => list.value?.querySelector(`[data-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest' }))
}
function onKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
  if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return
  if (event.key === 'j') step(1)
  if (event.key === 'k') step(-1)
}
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))

const STATUSES: Array<[InboxStatus, string]> = [['pending', 'Pendentes'], ['approved', 'Resolvidos'], ['rejected', 'Descartados']]
</script>

<template>
  <div class="pn-inbox" :class="{ 'has-open': openId }">
    <aside ref="list" class="pn-inbox-list">
      <header class="pn-head"><h1>Caixa</h1><p class="mut">{{ pendingTotal ? `${pendingTotal} ${pendingTotal === 1 ? 'pendente' : 'pendentes'}` : 'Tudo em dia' }}</p></header>
      <div class="pn-seg is-full" role="group" aria-label="Situação">
        <NuxtLink v-for="[key, label] in STATUSES" :key="key" :to="link({ situacao: key })" :aria-current="status === key ? 'true' : undefined" replace>{{ label }}</NuxtLink>
      </div>
      <div class="fil">
        <NuxtLink class="chip" :to="link({ tipo: null })" replace :aria-pressed="!kind">Tudo</NuxtLink>
        <NuxtLink v-for="key in KIND_KEYS" :key="key" class="chip" :to="link({ tipo: key })" replace :aria-pressed="kind === key"><PnIcon :name="KINDS[key].icon" />{{ KINDS[key].many }}<b v-if="pending[key] && status === 'pending'">{{ pending[key] }}</b></NuxtLink>
      </div>
      <div class="pn-searchbox is-small"><PnIcon name="search" /><input v-model="query" type="search" placeholder="Buscar na caixa" aria-label="Buscar na caixa" autocomplete="off" /></div>
      <PnEmpty v-if="problem" title="Não consegui ler a caixa" :text="problem" retry @retry="load()" />
      <PnSkeleton v-else-if="loading && !items.length" :lines="6" />
      <p v-else-if="loaded && !items.length" class="mut pn-list-none">{{ query ? 'Nada com essas palavras.' : status === 'pending' ? 'Nenhum pedido esperando.' : 'Nada aqui ainda.' }}</p>
      <TransitionGroup v-else name="pn-mail" tag="ul" class="pn-mails">
        <li v-for="row in rows" :key="row.id" :data-id="row.id">
          <NuxtLink :to="`${PANEL_PATH}/caixa/${row.id}`" :replace="Boolean(openId)" :aria-current="row.items.some((item) => item.id === openId) ? 'true' : undefined">
            <i :class="`is-${row.lead.kind}`"><PnIcon :name="KINDS[row.lead.kind].icon" /><b v-if="row.items.length > 1" class="pn-many" :aria-label="`${row.items.length} avisos`">{{ row.items.length }}</b></i>
            <span><b>{{ rowText(row).title }}</b><small>{{ rowText(row).place }}</small><em>{{ rowText(row).line }}</em></span>
            <time :datetime="row.lead.at" :title="exactTime(row.lead.at)">{{ ago(row.lead.at) }}</time>
          </NuxtLink>
        </li>
      </TransitionGroup>
      <button v-if="total > items.length && items.length" type="button" class="bt p3" :disabled="loading" @click="load({ more: true, quiet: true })">Ver mais {{ count(total - items.length) }}</button>
      <p class="pn-keys mut" aria-hidden="true"><kbd>J</kbd><kbd>K</kbd> próximo e anterior <kbd>Ctrl</kbd><kbd>Enter</kbd> publicar</p>
    </aside>
    <div class="pn-inbox-open">
      <NuxtPage v-if="openId" :page-key="(page) => page.path" :transition="{ name: 'pn-page', mode: 'out-in' }" />
      <PnEmpty v-else-if="loaded && !items.length && status === 'pending' && !query" title="Caixa vazia" text="Quando alguém avisar um erro ou cadastrar uma igreja, aparece aqui e no Telegram." />
    </div>
  </div>
</template>
