<script setup lang="ts">
import { pathFor } from '../../../../diretorio/lib/routes'
import type { FoundChurch, HistoryPage, PanelChurch, PanelCountry, Patch, Saved } from '../../../lib/types'
import { KINDS } from '../../../lib/labels'

const route = useRoute()
const slug = String(route.params.slug)
const { country: readCountry, undone, ask, notify, published } = usePanel()
const country = shallowRef<PanelCountry | null>(null)
const { data: church, loading, problem, load } = usePanelData(async (signal) => {
  const found = await panelApi<PanelChurch>(`churches/${encodeURIComponent(slug)}`, { signal })
  country.value = await readCountry(found.country)
  return found
})
onMounted(load)
watch(undone, (change) => change?.result.church?.id === church.value?.id && void load())
useHead({ title: () => church.value?.record.name ?? 'Igreja' })
const onSaved = (saved: Saved) => (church.value = saved.church)

const dirty = ref(false)
onBeforeRouteLeave(() => !dirty.value || ask({ title: 'Sair sem publicar?', text: 'As mudanças que você fez nesta ficha se perdem.', yes: 'Sair', danger: true }))
const warn = (event: BeforeUnloadEvent) => dirty.value && event.preventDefault()
onMounted(() => addEventListener('beforeunload', warn))
onBeforeUnmount(() => removeEventListener('beforeunload', warn))

const hidden = computed(() => church.value?.status === 'unknown')
const siteUrl = computed(() => (church.value && country.value ? pathFor({ view: 'church', organization: church.value.record.organization, slug: church.value.slug }, country.value.country, 'pt') : ''))
const busy = ref(false)
async function change(patch: Patch, text: string) {
  busy.value = true
  try {
    const saved = await panelApi<Saved>('churches/save', { method: 'POST', body: { id: church.value!.id, patch } })
    onSaved(saved)
    void published(saved, text)
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    busy.value = false
  }
}
async function hide() {
  if (await ask({ title: 'Tirar esta igreja do site?', text: 'Ela some da busca e do mapa, e a página deixa de abrir. Dá para colocar de volta.', yes: 'Tirar do site', danger: true })) await change({ hidden: true }, 'Fora do site')
}
const merging = ref(false)
async function merge(twin: FoundChurch) {
  merging.value = false
  if (await ask({ title: 'Juntar as duas fichas?', text: `“${church.value!.record.name}” sai do site, e quem abrir o endereço dela vai para “${twin.name}”.`, yes: 'Juntar' })) await change({ hidden: true, sameAs: twin.id }, 'Repetida tirada do site')
}
const events = computed(() => (church.value?.events ?? []) as HistoryPage['items'])
const waiting = computed(() => church.value?.inbox.filter((item) => item.status === 'pending') ?? [])
</script>

<template>
  <div class="pn-page is-narrow">
    <NuxtLink :to="`${PANEL_PATH}/igrejas`" class="lk pn-back is-always"><PnIcon name="back" />Igrejas</NuxtLink>
    <PnEmpty v-if="problem" title="Não consegui abrir" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="loading && !church" :lines="8" />
    <template v-else-if="church && country">
      <header class="pn-open-head">
        <p class="pn-pills"><i v-if="hidden" class="pn-pill is-bad">fora do site</i><i v-else-if="church.record.closed" class="pn-pill is-bad">fechada</i><i v-if="church.panel" class="pn-pill is-ok">corrigida no painel</i><i v-if="church.record.unchecked" class="pn-pill">não conferida</i></p>
        <h1>{{ church.record.name }}</h1>
        <p class="mut">{{ [church.record.city, church.record.region, country.country.names.pt].filter(Boolean).join(', ') }}</p>
        <div class="pn-actions">
          <a v-if="!hidden" :href="siteUrl" target="_blank" rel="noopener" class="bt p3"><PnIcon name="external" />Ver no site</a>
          <button v-if="hidden" type="button" class="bt p1" :disabled="busy" @click="change({ hidden: false }, 'De volta ao site')"><PnIcon name="eye" />Colocar de volta no site</button>
          <button v-if="!hidden" type="button" class="bt p3" :disabled="busy" @click="merging = true"><PnIcon name="merge" />É repetida</button>
          <button v-if="!hidden" type="button" class="bt p3" :disabled="busy" @click="hide"><PnIcon name="hidden" />Tirar do site</button>
        </div>
      </header>
      <p v-if="church.sameAs" class="pn-notes"><PnIcon name="merge" />Repetição de <NuxtLink :to="`${PANEL_PATH}/igrejas/${church.sameAs.slug}`">{{ church.sameAs.name }}</NuxtLink>. O endereço dela leva para lá.</p>
      <ul v-if="waiting.length" class="pn-notes"><li v-for="item in waiting" :key="item.id"><PnIcon name="flag" />{{ KINDS[item.kind].one }} {{ ago(item.at) }}. <NuxtLink :to="`${PANEL_PATH}/caixa/${item.id}`">Abrir</NuxtLink></li></ul>
      <PnEditor :church="church" :country="country" :focus="['services']" @saved="onSaved" @dirty="dirty = $event" />
      <section v-if="church.record.sources?.length" class="pn-card pn-sources"><h2>De onde vieram os dados</h2><ul><li v-for="source in church.record.sources" :key="source"><a :href="source" target="_blank" rel="noopener noreferrer">{{ source.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }}</a></li></ul><p v-if="church.record.checkedAt" class="mut peq">Lidos em {{ church.record.checkedAt.split('-').reverse().join('/') }}</p></section>
      <section v-if="events.length" class="pn-card"><h2>O que mudou nesta ficha</h2><ul class="pn-events"><PnEvent v-for="event in events" :key="event.id" :event="event" bare /></ul></section>
      <PnSheet :open="merging" title="É repetida de qual?" @close="merging = false"><PnChurchSearch autofocus :except="church.id" :start="church.record.city ?? ''" @pick="merge" /></PnSheet>
    </template>
  </div>
</template>
