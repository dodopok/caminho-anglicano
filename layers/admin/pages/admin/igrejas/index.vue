<script setup lang="ts">
import type { CountrySummary } from '../../../../diretorio/lib/types'
import { serviceText } from '../../../lib/services'
import type { FoundChurch, PanelCountry, SearchPage } from '../../../lib/types'

useHead({ title: 'Igrejas' })
const FILTERS = [['', 'Todas'], ['untimed', 'Sem horário'], ['unplaced', 'Sem ponto no mapa'], ['unchecked', 'Não conferidas'], ['corrected', 'Corrigidas aqui'], ['closed', 'Fechadas'], ['hidden', 'Fora do site']] as const
const PAGE = 30
const { countries: readCountries, country: readCountry, notify } = usePanel()
const route = useRoute()
const text = (key: string) => (typeof route.query[key] === 'string' ? (route.query[key] as string) : '')
const query = ref(text('q'))
const country = ref(text('pais'))
const region = ref(text('estado'))
const organization = ref(text('jurisdicao'))
const filter = ref(FILTERS.find(([key]) => key === text('filtro'))?.[0] ?? '')

const items = shallowRef<FoundChurch[]>([])
const asked = computed(() => ({ q: query.value.trim() || undefined, country: country.value || undefined, region: region.value || undefined, organization: organization.value || undefined, filter: filter.value || undefined }))
const { data, loading, problem, load } = usePanelData(async (signal) => {
  const page = await panelApi<SearchPage>('churches', { query: { ...asked.value, limit: PAGE }, signal })
  if (!signal.aborted) items.value = page.items
  return page
})
onMounted(load)
let timer: ReturnType<typeof setTimeout>
watch(asked, (now, before) => {
  clearTimeout(timer)
  timer = setTimeout(load, now.q === before.q ? 0 : 240)
  void navigateTo({ query: { ...(now.q && { q: now.q }), ...(now.country && { pais: now.country }), ...(now.region && { estado: now.region }), ...(now.organization && { jurisdicao: now.organization }), ...(now.filter && { filtro: now.filter }) } }, { replace: true })
})
onBeforeUnmount(() => clearTimeout(timer))

const more = ref(false)
async function loadMore() {
  if (more.value || loading.value || !data.value || items.value.length >= data.value.total) return
  more.value = true
  const same = asked.value
  try {
    const page = await panelApi<SearchPage>('churches', { query: { ...same, offset: items.value.length, limit: PAGE } })
    if (same === asked.value) items.value = [...items.value, ...page.items]
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    more.value = false
  }
}
/** Perto do fim da lista, as próximas já vêm. */
const end = useTemplateRef<HTMLElement>('end')
onMounted(() => {
  const watcher = new IntersectionObserver(([entry]) => entry?.isIntersecting && void loadMore(), { rootMargin: '500px' })
  watch(end, (element) => (watcher.disconnect(), element && watcher.observe(element)), { immediate: true })
  onBeforeUnmount(() => watcher.disconnect())
})

const countries = shallowRef<CountrySummary[]>([])
const options = shallowRef<PanelCountry | null>(null)
onMounted(async () => (countries.value = (await readCountries().catch(() => [])).filter((entry) => entry.churches)))
watch(country, async (code, before) => {
  if (before !== undefined) region.value = organization.value = ''
  options.value = code ? await readCountry(code).catch(() => null) : null
}, { immediate: true })

const exporting = ref(false)
async function download() {
  exporting.value = true
  try {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await panelApi<Blob>('churches/export', { query: asked.value, responseType: 'blob' }))
    link.download = `igrejas-${today()}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    exporting.value = false
  }
}
const times = (church: FoundChurch) => (church.services ?? []).filter((service) => !service.kind && service.time).slice(0, 2).map(serviceText).join(' · ')
const clear = () => (query.value = country.value = region.value = organization.value = filter.value = '')
</script>

<template>
  <div class="pn-page">
    <header class="pn-head is-row">
      <div><h1>Igrejas</h1><p class="mut" aria-live="polite">{{ data ? `${count(data.total)} ${data.total === 1 ? 'encontrada' : 'encontradas'}` : 'Procurando…' }}</p></div>
      <NuxtLink :to="`${PANEL_PATH}/igrejas/nova`" class="bt p1"><PnIcon name="plus" />Nova igreja</NuxtLink>
    </header>
    <div class="pn-searchbox"><PnIcon name="search" /><input v-model="query" type="search" placeholder="Nome, cidade, endereço ou CEP" aria-label="Buscar igrejas" autocomplete="off" /><span v-if="loading" class="pn-spin" /></div>
    <div class="fil" role="group" aria-label="Filtros"><button v-for="[key, label] in FILTERS" :key="key" type="button" class="chip" :aria-pressed="filter === key" @click="filter = key">{{ label }}</button></div>
    <div class="pn-selects">
      <select v-model="country" aria-label="País"><option value="">Todos os países</option><option v-for="entry in countries" :key="entry.code" :value="entry.code">{{ entry.names.pt }}</option></select>
      <select v-if="options?.regions.length" v-model="region" aria-label="Estado ou região"><option value="">Todos os estados</option><option v-for="entry in options.regions" :key="entry.code" :value="entry.code">{{ entry.names.pt }}</option></select>
      <select v-if="options" v-model="organization" aria-label="Jurisdição"><option value="">Todas as jurisdições</option><option v-for="entry in options.organizations" :key="entry.slug" :value="entry.slug">{{ entry.acronym ?? entry.names.pt }}</option></select>
      <button type="button" class="lk" :disabled="exporting || !data?.total" @click="download"><span v-if="exporting" class="pn-spin" /><PnIcon v-else name="download" />Baixar planilha</button>
    </div>
    <PnEmpty v-if="problem" title="Não consegui buscar" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="!data" :lines="8" />
    <PnEmpty v-else-if="!items.length" title="Nenhuma igreja assim" text="Tente menos palavras ou outro filtro."><button type="button" class="bt p3" @click="clear">Limpar a busca</button></PnEmpty>
    <template v-else>
      <ul class="pn-results" :class="{ 'is-stale': loading }">
        <li v-for="(church, index) in items" :key="church.id" :style="{ '--k': index % 30 }">
          <NuxtLink :to="`${PANEL_PATH}/igrejas/${church.slug}`">
            <span><b>{{ church.name }}</b><small>{{ [church.city, church.region, countries.find((entry) => entry.code === church.country)?.names.pt ?? church.country].filter(Boolean).join(', ') }}</small></span>
            <em :class="{ 'is-none': !times(church) }"><PnIcon name="clock" />{{ times(church) || 'Sem horário' }}</em>
            <span class="pn-pills"><i v-if="church.corrected" class="pn-pill is-ok">corrigida</i><i v-if="church.status === 'unknown'" class="pn-pill is-bad">fora do site</i><i v-else-if="church.status !== 'open'" class="pn-pill is-bad">fechada</i><i v-if="church.unchecked" class="pn-pill">não conferida</i><i v-if="church.unplaced" class="pn-pill">sem ponto</i></span>
            <PnIcon name="next" />
          </NuxtLink>
        </li>
      </ul>
      <div v-if="data.total > items.length" ref="end" class="pn-end"><span class="pn-spin" /></div>
    </template>
  </div>
</template>
