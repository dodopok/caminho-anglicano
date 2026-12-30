<script setup lang="ts">
import type { CountrySummary } from '../../../../diretorio/lib/types'
import { emptyForm, type ChurchForm } from '../../../lib/form'
import type { GooglePlace, PanelCountry, Saved } from '../../../lib/types'

useHead({ title: 'Nova igreja' })
const { countries: readCountries, country: readCountry, notify } = usePanel()
const countries = shallowRef<CountrySummary[]>([])
const code = ref('BR')
const country = shallowRef<PanelCountry | null>(null)
const start = shallowRef<ChurchForm>(emptyForm())
const version = ref(0)
const problem = ref('')
watch(code, async (next) => {
  problem.value = ''
  try {
    country.value = await readCountry(next)
  }
  catch (error) {
    problem.value = problemOf(error)
  }
}, { immediate: true })
onMounted(async () => (countries.value = await readCountries().catch(() => [])))
const summary = computed(() => countries.value.find((entry) => entry.code === code.value))

/* ---------- copiar do Google ---------- */

const query = ref('')
const searching = ref(false)
const places = shallowRef<GooglePlace[] | null>(null)
async function search() {
  if (query.value.trim().length < 3 || searching.value) return
  searching.value = true
  places.value = null
  try {
    places.value = await panelApi<GooglePlace[]>('places/search', { method: 'POST', body: { query: query.value.trim() } })
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    searching.value = false
  }
}
function take(place: GooglePlace) {
  const form = emptyForm()
  const kind = (['instagram', 'facebook', 'youtube'] as const).find((name) => place.website?.includes(`${name}.com`)) ?? 'website'
  // "Rua A, 10 - Centro, Recife - PE, 50050-000, Brasil"
  const parts = place.address.split(', ').filter((part) => part !== country.value?.country.names.pt)
  if (code.value === 'BR' && /^\d{5}-\d{3}$/.test(parts.at(-1) ?? '')) form.postalCode = parts.pop()!
  const [, city, region] = parts.at(-1)?.match(/^(.+) - ([A-Z]{2})$/) ?? []
  if (city && country.value?.regions.some((entry) => entry.code === region)) {
    Object.assign(form, { city, region })
    parts.pop()
  }
  Object.assign(form, { name: place.name, address: parts.join(', '), lat: place.lat ?? null, lng: place.lng ?? null })
  form.links.phone = place.phone ?? ''
  if (place.website) form.links[kind] = place.website
  start.value = form
  places.value = null
  version.value++
}
const onSaved = ({ church }: Saved) => navigateTo(`${PANEL_PATH}/igrejas/${church.slug}`)
</script>

<template>
  <div class="pn-page is-narrow">
    <NuxtLink :to="`${PANEL_PATH}/igrejas`" class="lk pn-back is-always"><PnIcon name="back" />Igrejas</NuxtLink>
    <header class="pn-head"><h1>Nova igreja</h1><p class="mut">Nome, jurisdição, cidade e o ponto no mapa bastam para publicar. O resto pode vir depois.</p></header>
    <section class="pn-card pn-google">
      <h2>Copiar do Google</h2>
      <form @submit.prevent="search"><div class="pn-searchbox is-small"><PnIcon name="search" /><input v-model="query" type="search" placeholder="Nome da igreja e cidade" aria-label="Procurar no Google" enterkeyhint="search" /></div><button type="submit" class="bt p2" :disabled="searching"><span v-if="searching" class="pn-spin" />Procurar</button></form>
      <ul v-if="places" class="pn-found"><li v-if="!places.length" class="mut">O Google não achou nada com esse nome.</li><li v-for="place in places" :key="place.address + place.name"><button type="button" @click="take(place)"><PnIcon name="church" /><span>{{ place.name }}<small>{{ place.address }}</small></span></button></li></ul>
    </section>
    <label class="pn-field pn-country"><span>País</span><select v-model="code"><option v-if="!countries.length" value="BR">Brasil</option><option v-for="entry in countries" :key="entry.code" :value="entry.code">{{ entry.names.pt }}</option></select></label>
    <p v-if="summary && summary.coverage < 3" class="pn-notes"><PnIcon name="warning" />O site ainda mostra só as dioceses de {{ summary.names.pt }}. A ficha fica guardada, e aparece quando as igrejas do país entrarem.</p>
    <p v-if="problem" class="pn-alert"><PnIcon name="warning" />{{ problem }}</p>
    <PnEditor v-else-if="country" :key="`${country.country.code}${version}`" :country="country" :start="start" @saved="onSaved" />
    <PnSkeleton v-else />
  </div>
</template>
