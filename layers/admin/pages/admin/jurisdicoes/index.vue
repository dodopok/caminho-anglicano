<script setup lang="ts">
import type { CountrySummary, Diocese, Organization } from '../../../../diretorio/lib/types'
import { answerText, POSITIONS } from '../../../lib/labels'
import type { PanelCountry } from '../../../lib/types'

useHead({ title: 'Jurisdições' })
const { countries: readCountries, country: readCountry, undone } = usePanel()
const route = useRoute()
const code = computed(() => (typeof route.query.pais === 'string' ? route.query.pais : 'BR'))
const countries = shallowRef<CountrySummary[]>([])
onMounted(async () => (countries.value = await readCountries().catch(() => [])))
const { data: country, loading, problem, load } = usePanelData<PanelCountry>(() => readCountry(code.value))
watch([code, undone], () => void load(), { immediate: true })
const organizations = computed(() => country.value?.organizations.filter((entry) => !entry.network && !entry.unconfirmed && !entry.independent) ?? [])
const answered = (entry: Organization | Diocese) => POSITIONS.filter(({ id }) => entry.answers?.[id]?.value)
const line = (entry: Organization | Diocese) => answered(entry).map(({ id }) => answerText(id, entry.answers![id]!.value)).join(' · ')
const dioceses = (slug: string) => country.value?.dioceses.filter((entry) => entry.organization === slug) ?? []
const to = (slug: string) => ({ path: `${PANEL_PATH}/jurisdicoes/${slug}`, query: { pais: code.value } })
</script>

<template>
  <div class="pn-page">
    <header class="pn-head"><h1>Jurisdições</h1><p class="mut">O que cada uma afirma sobre culto, ordenação e casamento. Vale para todas as igrejas dela que não têm resposta própria.</p></header>
    <div class="pn-selects"><select :value="code" aria-label="País" @change="navigateTo({ query: { pais: ($event.target as HTMLSelectElement).value } }, { replace: true })"><option v-if="!countries.length" value="BR">Brasil</option><option v-for="entry in countries" :key="entry.code" :value="entry.code">{{ entry.names.pt }}</option></select></div>
    <PnEmpty v-if="problem" title="Não consegui ler" :text="problem" retry @retry="load" />
    <PnSkeleton v-else-if="loading && !country" :lines="7" />
    <div v-else class="pn-orgs" :class="{ 'is-stale': loading }">
      <section v-for="organization in organizations" :key="organization.slug" class="pn-card">
        <NuxtLink :to="to(organization.slug)" class="pn-org"><DirOrganizationLogo :organization="organization" /><span><b>{{ organization.names.pt }}</b><small>{{ line(organization) || 'Nenhuma posição ainda' }}</small></span><em class="pn-pill" :class="{ 'is-ok': answered(organization).length === POSITIONS.length }">{{ answered(organization).length }} de {{ POSITIONS.length }}</em><PnIcon name="next" /></NuxtLink>
        <details v-if="dioceses(organization.slug).length"><summary>{{ dioceses(organization.slug).length }} {{ dioceses(organization.slug).length === 1 ? 'diocese' : 'dioceses' }}<PnIcon name="down" /></summary>
          <ul><li v-for="diocese in dioceses(organization.slug)" :key="diocese.slug"><NuxtLink :to="to(diocese.slug)"><span>{{ diocese.names.pt }}</span><small>{{ answered(diocese).length ? `${answered(diocese).length} próprias` : 'segue a jurisdição' }}</small></NuxtLink></li></ul>
        </details>
      </section>
    </div>
  </div>
</template>
