<script setup lang="ts">
import type { CountrySummary } from '../../diretorio/lib/types'
import type { ChurchForm } from '../lib/form'
import { writtenIn } from '../lib/notice'
import { countryOf, formFromSubmission, roleOf } from '../lib/submission'
import type { FoundChurch, InboxItem, PanelChurch, PanelCountry, SearchPage } from '../lib/types'

/** Uma igreja cadastrada por alguém: já vem preenchida, com aviso se ela parece existir. */
const props = defineProps<{ item: Extract<InboxItem, { source: 'church' }> }>()
const emit = defineEmits<{ settled: [], dirty: [dirty: boolean] }>()
const { countries: readCountries, country: readCountry } = usePanel()
const body = computed(() => props.item.body)
const isOpen = computed(() => props.item.status === 'pending')
const inbox = { source: 'church' as const, id: props.item.id }

const countries = shallowRef<CountrySummary[]>([])
const code = ref('')
const country = shallowRef<PanelCountry | null>(null)
const start = shallowRef<ChurchForm | null>(null)
const problem = ref('')
const alike = shallowRef<FoundChurch[]>([])
/** A ficha que já existe e que este cadastro completa. */
const existing = shallowRef<PanelChurch | null>(null)

async function open(next: string) {
  problem.value = ''
  start.value = null
  try {
    code.value = next
    country.value = await readCountry(next)
    start.value = formFromSubmission(body.value, country.value)
    void findAlike(start.value)
  }
  catch (error) {
    problem.value = problemOf(error)
  }
}
/** Palavras que toda igreja tem não ajudam a achar a repetida. */
const COMMON = /^(igreja|paroquia|missao|anglicana?|episcopal|church|parish|the|of|da|de|do|das|dos|em|and|e|st|saint|sao|santo|santa)$/
async function findAlike(form: ChurchForm) {
  const words = form.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !COMMON.test(word))
  const queries = [[...words.slice(0, 2), form.city].join(' '), form.address && form.city ? `${form.address.split(/[,-]/)[0]} ${form.city}` : ''].filter((query) => query.trim().length > 3)
  const pages = await Promise.all(queries.map((q) => panelApi<SearchPage>('churches', { query: { q, country: code.value, limit: 3 } }).catch(() => null)))
  alike.value = [...new Map(pages.flatMap((page) => page?.items ?? []).map((church) => [church.id, church])).values()].slice(0, 3)
}
onMounted(async () => {
  if (!isOpen.value) return
  try {
    countries.value = await readCountries()
    await open(countryOf(body.value, countries.value))
  }
  catch (error) {
    problem.value = problemOf(error)
  }
})
async function use(church: FoundChurch) {
  existing.value = await panelApi<PanelChurch>(`churches/${church.slug}`).catch((error) => ((problem.value = problemOf(error)), null))
}
const summary = computed(() => countries.value.find((entry) => entry.code === code.value))
const raw = computed(() => ([
  ['Jurisdição', body.value.jurisdiction], ['Endereço', body.value.address], ['Horários', body.value.schedules], ['Clero', body.value.pastors], ['Site', body.value.website],
  ['Instagram', body.value.instagram], ['YouTube', body.value.youtube], ['Spotify', body.value.spotify], ['Descrição', body.value.description],
] as const).filter(([, value]) => value?.trim()))
</script>

<template>
  <div class="pn-report">
    <header class="pn-open-head">
      <p class="pn-kind"><PnIcon name="church" />Igreja nova<span>{{ ago(item.at) }}</span><span v-if="/versão em inglês/.test(body.description ?? '')" class="pn-pill">em inglês</span></p>
      <h1>{{ body.name }}</h1>
      <p v-if="roleOf(body)" class="mut">Quem cadastrou: {{ roleOf(body) }}</p>
    </header>
    <section class="pn-card pn-said">
      <h2>O que a pessoa escreveu</h2>
      <dl class="pn-facts"><template v-for="[label, value] in raw" :key="label"><dt>{{ label }}</dt><dd><PnText :text="value!" /></dd></template></dl>
      <PnContact v-if="body.responsible_email" :contact="body.responsible_email" :subject="body.name" :lang="writtenIn(body.description)" />
    </section>

    <template v-if="isOpen">
      <p v-if="problem" class="pn-alert"><PnIcon name="warning" />{{ problem }}</p>
      <section v-if="alike.length && !existing" class="pn-card pn-alike pn-pop">
        <h2>Será que já está no site?</h2>
        <ul><li v-for="church in alike" :key="church.id"><span><b>{{ church.name }}</b><small>{{ [church.address, church.city].filter(Boolean).join(', ') }}</small></span><button type="button" class="bt p3" @click="use(church)">É esta</button></li></ul>
      </section>
      <template v-if="existing && country">
        <p class="pn-notes"><PnIcon name="church" />Este cadastro vai completar a ficha de {{ existing.record.name }}. <button type="button" class="lk" @click="existing = null">Não, é outra igreja</button></p>
        <PnEditor :key="existing.id" :church="existing" :country="country" :focus="['services', 'contact']" :inbox="inbox" review @saved="emit('settled')" @dirty="emit('dirty', $event)" />
      </template>
      <template v-else-if="country && start">
        <label class="pn-field pn-country"><span>País</span><select :value="code" @change="open(($event.target as HTMLSelectElement).value)"><option v-for="entry in countries" :key="entry.code" :value="entry.code">{{ entry.names.pt }}</option></select></label>
        <p v-if="summary && summary.coverage < 3" class="pn-notes"><PnIcon name="warning" />O site ainda mostra só as dioceses de {{ summary.names.pt }}. A ficha fica guardada, e aparece quando as igrejas do país entrarem.</p>
        <PnEditor :key="code" :country="country" :start="start" :inbox="inbox" :email="body.responsible_email ?? ''" @saved="emit('settled')" />
      </template>
      <PnSkeleton v-else-if="!problem" />
      <PnSettle :items="[inbox]" resolve="Resolver sem publicar" @settled="emit('settled')" />
    </template>
  </div>
</template>
