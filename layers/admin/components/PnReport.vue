<script setup lang="ts">
import { organizationTopics } from '../lib/profile'
import { formOf, namesOf, SECTIONS, type Section } from '../lib/form'
import { combine, partsOf, type Report } from '../lib/group'
import { KINDS } from '../lib/labels'
import { noticeOf, sectionOf } from '../lib/notice'
import type { InboxItem, InboxRef, InboxRefs, ReportBody, PanelChurch, PanelCountry, Saved } from '../lib/types'

/**
 * Um aviso de erro ou uma mensagem: o que a pessoa disse, e a correção pronta para publicar.
 * Os outros avisos que esperam sobre a mesma igreja vêm juntos, numa publicação só.
 */
const props = defineProps<{ item: Extract<InboxItem, { source: 'report' }> }>()
const emit = defineEmits<{ settled: [ids: string[]], gone: [id: string], dirty: [dirty: boolean] }>()
const { country: readCountry, notify, published } = usePanel()

const notice = computed(() => noticeOf(props.item.body))
const details = computed(() => props.item.body.details)
const isOpen = computed(() => props.item.status === 'pending')

const church = shallowRef<PanelChurch | null>(null)
const country = shallowRef<PanelCountry | null>(null)
const loading = ref(false)
const problem = ref('')
/** O aviso é sobre a posição de uma jurisdição ou diocese inteira. */
const profile = computed(() => (details.value?.target && ['organization', 'diocese'].includes(details.value.target.kind) ? details.value.target : null))

async function read(slug: string) {
  loading.value = true
  problem.value = ''
  try {
    const found = await panelApi<PanelChurch>(`churches/${encodeURIComponent(slug)}`)
    country.value = await readCountry(found.country)
    church.value = found
  }
  catch (error) {
    problem.value = problemOf(error)
  }
  finally {
    loading.value = false
  }
}
onMounted(async () => {
  if (props.item.church) return read(props.item.church.slug)
  if (profile.value?.country) country.value = await readCountry(profile.value.country).catch(() => null)
})

/* ---------- os avisos desta igreja ---------- */

/** Descartados aqui, um a um. */
const gone = ref(new Set<string>())
const reports = computed<Report[]>(() => {
  const mine = { id: props.item.id, at: props.item.at, details: details.value }
  const others = props.item.kind === 'report'
    ? (church.value?.inbox ?? []).filter((entry) => entry.kind === 'report' && entry.status === 'pending' && entry.id !== mine.id).map(({ id, at, body }) => ({ id, at, details: (body as ReportBody).details }))
    : []
  return [...others.filter(({ details: known }) => known?.version), mine].filter(({ id }) => !gone.value.has(id)).sort((a, b) => a.at.localeCompare(b.at))
})
const record = computed(() => church.value && formOf(church.value.record))
const parts = computed(() => (record.value ? partsOf(record.value, reports.value, country.value, namesOf(country.value)) : []))
const chosen = ref(new Set<string>())
// O que só a pessoa que administra pode resolver fica desmarcado, para não sumir sem ser visto.
watch(church, () => (chosen.value = new Set(parts.value.filter(({ state }) => parts.value.length === 1 || state !== 'read').map(({ id }) => id))))
const accepted = computed(() => parts.value.filter(({ id }) => chosen.value.has(id)))
const suggestion = computed(() => record.value && combine(record.value, accepted.value, country.value))

const refOf = (id: string) => ({ source: 'report' as const, id })
const pendingRefs = computed(() => reports.value.map(({ id }) => refOf(id)))
/** O que publicar resolve. */
const inbox = computed<InboxRefs | null>(() => {
  const [first, ...also] = church.value ? accepted.value.map(({ id }) => refOf(id)) : [refOf(props.item.id)]
  return first ? { ...first, ...(also.length && { also }) } : null
})
const settledNow = () => emit('settled', accepted.value.map(({ id }) => id))
const settle = useTemplateRef<{ discard: (items: InboxRef[]) => void }>('settle')
function onDiscarded(ids: string[]) {
  if (ids.length >= reports.value.length) return emit('settled', ids)
  for (const id of ids) {
    gone.value.add(id)
    chosen.value.delete(id)
    emit('gone', id)
  }
}

/** Tudo o que a pessoa contou já está na ficha: não há o que publicar, só o que resolver. */
const settled = computed(() => parts.value.length > 0 && parts.value.every(({ state }) => state === 'same'))
const section = computed(() => sectionOf(props.item.body, notice.value))
const editor = useTemplateRef<{ goTo: (section: Section) => Promise<void> }>('editor')
const openPart = (part: Section) => editor.value?.goTo(part)
const choosing = ref(false)
async function choose(slug: string) {
  choosing.value = false
  await read(slug)
}

/* ---------- repetida ---------- */

const twin = shallowRef<PanelChurch | null>(null)
watch(() => suggestion.value?.twin, async (slug) => {
  twin.value = slug ? await panelApi<PanelChurch>(`churches/${encodeURIComponent(slug)}`).catch(() => null) : null
}, { immediate: true })
const merging = ref(false)
async function merge() {
  if (!church.value || !twin.value) return
  merging.value = true
  try {
    const saved = await panelApi<Saved>('churches/save', { method: 'POST', body: { id: church.value.id, patch: { hidden: true, sameAs: twin.value.id }, inbox: inbox.value } })
    void published(saved, 'Repetida tirada do site')
    settledNow()
  }
  catch (error) {
    notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    merging.value = false
  }
}
const contacts = computed(() => [...new Set(parts.value.map((part) => part.details?.contact?.trim() ?? '').filter(Boolean))])
/** Página citada como fonte: só quando todos os aceitos citam a mesma. */
const source = computed(() => {
  const links = new Set(accepted.value.map((part) => noticeOf({ text: '', details: part.details }).link))
  return links.size === 1 ? [...links][0]! : ''
})
const said = computed(() => [...notice.value.answers, ...(notice.value.message ? [{ question: '', answer: notice.value.message }] : [])])
const siteLink = computed(() => notice.value.url)
</script>

<template>
  <div class="pn-report">
    <header class="pn-open-head">
      <p class="pn-kind"><PnIcon :name="KINDS[item.kind].icon" />{{ notice.part && item.kind === 'message' ? notice.part : KINDS[item.kind].one }}<span>{{ ago(item.at) }}</span><span v-if="notice.english" class="pn-pill">em inglês</span></p>
      <h1>{{ church?.record.name ?? item.church?.name ?? notice.title }}</h1>
      <p class="mut">{{ notice.place }}
        <NuxtLink v-if="church" :to="`${PANEL_PATH}/igrejas/${church.slug}`" class="lk">Ficha inteira</NuxtLink>
        <a v-if="siteLink" :href="siteLink" target="_blank" rel="noopener" class="lk">Ver no site<PnIcon name="external" /></a>
      </p>
    </header>

    <PnReports v-if="isOpen && parts.length > 1" v-model="chosen" :parts="parts" @discard="settle?.discard([refOf($event)])" @open="openPart" />
    <PnContact v-for="contact in isOpen && parts.length > 1 ? contacts : []" :key="contact" :contact="contact" :subject="church?.record.name ?? notice.title" :english="notice.english" />
    <section v-if="!isOpen || parts.length <= 1" class="pn-card pn-said">
      <h2 v-if="notice.part && item.kind === 'report'">{{ notice.part }}<small v-if="notice.reason">{{ notice.reason }}</small></h2>
      <div class="pn-versus" :class="{ 'is-single': !notice.current }">
        <div v-if="notice.current" class="is-now"><h3>No site, quando avisaram</h3><p>{{ notice.current }}</p></div>
        <div class="is-said"><h3>{{ item.kind === 'report' ? 'Segundo a pessoa' : 'O que escreveram' }}</h3>
          <dl><template v-for="(line, index) in said" :key="index"><dt v-if="line.question">{{ line.question }}</dt><dd><PnText :text="line.answer" /></dd></template></dl>
          <p v-if="!said.length" class="mut">A pessoa não escreveu nada.</p>
        </div>
      </div>
      <PnContact v-if="notice.contact" :contact="notice.contact" :subject="church?.record.name ?? notice.title" :english="notice.english" />
      <p v-else class="mut peq">Não deixou contato.</p>
    </section>

    <template v-if="isOpen">
      <PnSkeleton v-if="loading" :lines="4" />
      <p v-else-if="problem" class="pn-alert"><PnIcon name="warning" />{{ problem }}</p>

      <section v-if="twin && church" class="pn-card pn-twin">
        <h2>Duas fichas da mesma igreja?</h2>
        <div class="pn-versus">
          <div><h3>Sai do site</h3><p><b>{{ church.record.name }}</b><br />{{ [church.record.address, church.record.city].filter(Boolean).join(', ') }}</p></div>
          <div class="is-said"><h3>Fica</h3><p><b>{{ twin.record.name }}</b><br />{{ [twin.record.address, twin.record.city].filter(Boolean).join(', ') }}</p></div>
        </div>
        <p class="mut peq">Quem abrir o endereço antigo vai para a que fica. Confira antes se a que fica tem os horários e o contato.</p>
        <button type="button" class="bt p1" :disabled="merging" @click="merge"><span v-if="merging" class="pn-spin" /><PnIcon v-else name="merge" />Juntar as duas</button>
      </section>

      <template v-if="church && country && suggestion">
        <ul v-if="suggestion.notes.length" class="pn-notes"><li v-for="note in suggestion.notes" :key="note"><PnIcon name="warning" /><PnText :text="note" /></li>
          <li v-if="suggestion.open.length" class="pn-notes-do"><button v-for="part in suggestion.open" :key="part" type="button" class="bt p3" @click="openPart(part)"><PnIcon name="next" />Abrir {{ SECTIONS[part].label }}</button></li>
        </ul>
        <PnEditor ref="editor" :key="church.id" :church="church" :country="country" :start="suggestion.form" :focus="section && parts.length === 1 ? [section] : []" :inbox="inbox" :source="source" :seek-point="suggestion.seek" :idle="settled ? 'A ficha já diz o que a pessoa contou. É só marcar como resolvido.' : undefined" review @saved="settledNow" @dirty="emit('dirty', $event)" />
      </template>
      <PnProfile v-else-if="profile && country" :slug="profile.slug" :country="country" :inbox="refOf(item.id)" :start="organizationTopics(details)" :source="notice.link" @saved="emit('settled', [item.id])" @dirty="emit('dirty', $event)" />
      <section v-else-if="!loading" class="pn-card pn-attach">
        <p>{{ item.kind === 'report' ? 'Não achei a igreja deste aviso.' : 'É sobre uma igreja do site?' }}</p>
        <button type="button" class="bt p3" @click="choosing = true"><PnIcon name="search" />Escolher a igreja e corrigir</button>
        <NuxtLink v-if="item.kind === 'message'" :to="`${PANEL_PATH}/igrejas/nova`" class="bt p3"><PnIcon name="plus" />Cadastrar uma igreja</NuxtLink>
      </section>

      <PnSettle ref="settle" :items="pendingRefs" :done="settled" :resolve="item.kind === 'message' ? 'Marcar como resolvida' : settled ? 'Já está certo, resolver' : undefined" @settled="onDiscarded" />
      <PnSheet :open="choosing" title="Sobre qual igreja?" @close="choosing = false"><PnChurchSearch autofocus :start="item.kind === 'report' ? notice.title : ''" @pick="choose($event.slug)" /></PnSheet>
    </template>
  </div>
</template>
