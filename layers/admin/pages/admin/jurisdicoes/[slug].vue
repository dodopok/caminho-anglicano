<script setup lang="ts">
import type { PanelCountry } from '../../../lib/types'

const route = useRoute()
const slug = String(route.params.slug)
const { country: readCountry, countries: readCountries, undone, ask } = usePanel()
/** Sem o país no endereço (veio do histórico), procura em qual deles ela está. */
async function find(): Promise<PanelCountry> {
  const { pais } = route.query
  if (typeof pais === 'string') return readCountry(pais)
  for (const { code, coverage } of await readCountries()) {
    if (coverage < 2) break
    const country = await readCountry(code)
    if ([...country.organizations, ...country.dioceses].some((entry) => entry.slug === slug)) return country
  }
  throw Object.assign(new Error(), { statusCode: 404, data: { message: 'Não encontrei esta jurisdição.' } })
}
const { data: country, loading, problem, load } = usePanelData(find)
onMounted(load)
watch(undone, (change) => change?.result.organization === slug && void load())
const subject = computed(() => [...(country.value?.dioceses ?? []), ...(country.value?.organizations ?? [])].find((entry) => entry.slug === slug))
useHead({ title: () => subject.value?.names.pt ?? 'Jurisdição' })
const dirty = ref(false)
onBeforeRouteLeave(() => !dirty.value || ask({ title: 'Sair sem publicar?', text: 'As mudanças que você fez se perdem.', yes: 'Sair', danger: true }))
</script>

<template>
  <div class="pn-page is-narrow">
    <NuxtLink :to="{ path: `${PANEL_PATH}/jurisdicoes`, query: country ? { pais: country.country.code } : {} }" class="lk pn-back is-always"><PnIcon name="back" />Jurisdições</NuxtLink>
    <PnEmpty v-if="problem" title="Não consegui abrir" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="loading && !country" :lines="8" />
    <template v-else-if="country"><header class="pn-open-head"><h1>{{ subject?.names.pt }}</h1><p class="mut">{{ country.country.names.pt }}</p></header><PnProfile :slug="slug" :country="country" @saved="load" @dirty="dirty = $event" /></template>
  </div>
</template>
