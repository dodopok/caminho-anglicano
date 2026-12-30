<script setup lang="ts">
import type { FoundChurch, HistoryPage } from '../../lib/types'

const { home, loadHome, pending, pendingTotal, undone } = usePanel()
const problem = ref('')
async function read() {
  problem.value = ''
  try {
    await loadHome()
  }
  catch (error) {
    if (!home.value) problem.value = problemOf(error)
  }
}
const recent = usePanelData((signal) => panelApi<HistoryPage>('history', { query: { limit: 5 }, signal }))
onMounted(() => void Promise.all([read(), recent.load()]))
watch(undone, () => void recent.load())

const hour = new Date().getHours()
const greeting = hour < 5 || hour >= 18 ? 'Boa noite' : hour < 12 ? 'Bom dia' : 'Boa tarde'
const line = computed(() => {
  if (!home.value) return 'Abrindo a caixa…'
  if (!pendingTotal.value) return 'A caixa está vazia. Nenhum pedido esperando por você.'
  const { oldest } = home.value.pending
  return `${pendingTotal.value === 1 ? '1 pedido espera' : `${pendingTotal.value} pedidos esperam`} por você${oldest ? `. O mais antigo chegou ${ago(oldest)}` : ''}.`
})
const open = (church: FoundChurch) => navigateTo(`${PANEL_PATH}/igrejas/${church.slug}`)
const countries = computed(() => home.value?.countries.filter((country) => country.churches > 0) ?? [])
const all = ref(false)
</script>

<template>
  <div class="pn-page">
    <header class="pn-hello">
      <h1>{{ greeting }}</h1>
      <p>{{ line }}</p>
      <PnChurchSearch placeholder="Buscar qualquer igreja" @pick="open" />
    </header>
    <PnEmpty v-if="problem" title="Não consegui abrir" :text="problem" retry @retry="read" />
    <template v-else>
      <div class="pn-pendings">
        <PnPending v-for="kind in (['report', 'church', 'message'] as const)" :key="kind" :kind="kind" :total="pending[kind]" />
      </div>
      <div class="pn-cols">
        <section class="pn-card">
          <h2>Igrejas com horário</h2>
          <p class="mut peq">Quem procura uma igreja quer saber a hora do culto. Toque num país para ver onde falta.</p>
          <PnSkeleton v-if="!home" />
          <ul v-else class="pn-coverage">
            <li v-for="(country, index) in all ? countries : countries.slice(0, 6)" :key="country.code" :style="{ '--k': index }">
              <NuxtLink :to="{ path: `${PANEL_PATH}/igrejas`, query: { pais: country.code, filtro: 'untimed' } }">
                <span>{{ country.names.pt }}</span>
                <small>{{ count(country.timed) }} de {{ count(country.churches) }}</small>
                <i :style="{ '--p': country.timed / country.churches }" />
              </NuxtLink>
            </li>
          </ul>
          <button v-if="countries.length > 6" type="button" class="lk" @click="all = !all">{{ all ? 'Mostrar menos' : `Ver os ${countries.length} países` }}</button>
        </section>
        <section class="pn-card">
          <h2>Últimas mudanças</h2>
          <p v-if="home" class="mut peq">Nos últimos 7 dias: {{ home.week.resolved }} resolvidos e {{ home.week.dismissed }} descartados. {{ count(home.corrected) }} {{ home.corrected === 1 ? 'ficha corrigida' : 'fichas corrigidas' }} por aqui até hoje.</p>
          <PnSkeleton v-if="recent.loading.value && !recent.data.value" :lines="3" />
          <ul v-else-if="recent.data.value?.items.length" class="pn-events"><PnEvent v-for="event in recent.data.value.items" :key="event.id" :event="event" /></ul>
          <p v-else class="mut">O que você corrigir aparece aqui, com o botão de desfazer.</p>
          <NuxtLink v-if="recent.data.value && recent.data.value.total > 5" :to="`${PANEL_PATH}/historico`" class="lk">Ver tudo<PnIcon name="next" /></NuxtLink>
        </section>
      </div>
    </template>
  </div>
</template>
