<script setup lang="ts">
import { KINDS } from '../../../lib/labels'
import type { InboxItem } from '../../../lib/types'

const route = useRoute()
const id = String(route.params.id)
const { settle, load: reload } = useInbox()
const { undone, undo } = usePanel()
const { data: item, loading, problem, load } = usePanelData((signal) => panelApi<InboxItem>(`inbox/${encodeURIComponent(id)}`, { signal }))
onMounted(load)
/** Relê a tela inteira quando algo desta igreja muda por fora dela. */
const round = ref(0)
watch(undone, async (change) => {
  await load()
  if (change?.result.church?.slug === item.value?.church?.slug) round.value++
})

const settled = ref(false)
/** Resolvido: abre o próximo, sem passar pela lista. */
async function onSettled(ids: string[] = [id]) {
  settled.value = true
  const next = settle(ids)
  if (route.params.id !== id) return
  // Ficou algo desta igreja para ver: continua aqui.
  if (next === id) {
    await load()
    settled.value = false
    return void round.value++
  }
  await navigateTo(next ? `${PANEL_PATH}/caixa/${next}` : `${PANEL_PATH}/caixa`, { replace: true })
  if (!next) void reload({ quiet: true })
}
const dirty = ref(false)
const { ask } = usePanel()
const leaveGuard = () => (!dirty.value || settled.value ? true : ask({ title: 'Sair sem publicar?', text: 'As mudanças que você fez nesta ficha se perdem.', yes: 'Sair', danger: true }))
onBeforeRouteUpdate(leaveGuard)
onBeforeRouteLeave(leaveGuard)
useHead({ title: () => (item.value ? KINDS[item.value.kind].one : 'Caixa de entrada') })
</script>

<template>
  <article class="pn-open">
    <NuxtLink :to="`${PANEL_PATH}/caixa`" class="lk pn-back"><PnIcon name="back" />Caixa</NuxtLink>
    <PnEmpty v-if="problem" title="Não consegui abrir" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="loading && !item" :lines="7" />
    <template v-else-if="item">
      <div v-if="item.status !== 'pending'" class="pn-done" :class="`is-${item.status}`">
        <PnIcon :name="item.status === 'approved' ? 'check' : 'cross'" />
        <p><b>{{ STATUS_TEXT[item.status] }}</b><template v-if="item.reviewedAt"> {{ ago(item.reviewedAt) }}</template><template v-if="item.note">: “{{ item.note }}”</template></p>
        <button v-if="item.event" type="button" class="bt p3" @click="undo(item.event.id)"><PnIcon name="undo" />Desfazer</button>
      </div>
      <PnSubmission v-if="item.source === 'church'" :key="item.status" :item="item" @settled="onSettled()" @dirty="dirty = $event" />
      <PnReport v-else :key="`${item.status}-${round}`" :item="item" @settled="onSettled" @gone="settle([$event])" @dirty="dirty = $event" />
    </template>
  </article>
</template>
