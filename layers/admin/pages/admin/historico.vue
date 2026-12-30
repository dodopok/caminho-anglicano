<script setup lang="ts">
import type { HistoryPage } from '../../lib/types'

useHead({ title: 'Histórico' })
const { undone } = usePanel()
const PAGE = 40
const limit = ref(PAGE)
const { data, loading, problem, load } = usePanelData((signal) => panelApi<HistoryPage>('history', { query: { limit: Math.min(100, limit.value) }, signal }))
onMounted(load)
watch([undone, limit], () => void load())
const days = computed(() => {
  const groups = new Map<string, HistoryPage['items']>()
  for (const event of data.value?.items ?? []) {
    const day = new Date(event.at).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    groups.set(day, [...(groups.get(day) ?? []), event])
  }
  return [...groups]
})
</script>

<template>
  <div class="pn-page is-narrow">
    <header class="pn-head"><h1>Histórico</h1><p class="mut">Tudo o que o painel mudou. Qualquer mudança pode ser desfeita.</p></header>
    <PnEmpty v-if="problem" title="Não consegui ler" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="loading && !data" :lines="8" />
    <PnEmpty v-else-if="!data?.items.length" title="Nada por aqui ainda" text="A primeira correção que você publicar aparece nesta lista." />
    <template v-else>
      <section v-for="[day, events] in days" :key="day" class="pn-day"><h2>{{ day }}</h2><ul class="pn-events pn-card"><PnEvent v-for="event in events" :key="event.id" :event="event" /></ul></section>
      <button v-if="data.total > data.items.length && limit < 100" type="button" class="bt p3" :disabled="loading" @click="limit += PAGE">Ver mais</button>
    </template>
  </div>
</template>
