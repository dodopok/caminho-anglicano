<script setup lang="ts">
import { cityLabel, organizationName, organizationShort, type Item } from '../lib/directory'
import { animate } from '../lib/motion'
import { normalize } from '../lib/normalize'
import {
  currentText,
  howOf,
  mayNotKnow,
  missingFrom,
  questionsFor,
  reasonsFor,
  reportBody,
  reportId,
  subjectOf,
  valueOf,
  wholePage,
  withoutHow,
  type ReportDraft,
  type ReportTarget,
  type ReportValues,
} from '../lib/report'
import { worshipServices } from '../lib/schedule'
import { focusItem } from '../lib/seo'
import { loadText } from '../lib/text'
import type { Organization } from '../lib/types'

/** Avisar um erro: o que está errado, como é o certo e como a pessoa sabe. Sem isso, a equipe não tem o que corrigir. */
const props = defineProps<{ target: ReportTarget | 'find' | null }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, load, saved, page, sheet, link, itemLink } = useDirectory()
const route = useRoute()
const { remember } = useDirectoryReports()

/** Alvo do aviso: muda quando a pessoa escolhe a página ou o assunto dentro dela. */
const about = shallowRef<ReportTarget | null>(null)
/** Por onde a pessoa passou até aqui, para voltar uma tela e para o botão de origem dizer "Avisado". */
const trail = shallowRef<ReportTarget[]>([])
/** Nulo enquanto há motivos para escolher; vazio nos campos que vão direto à pergunta. */
const reason = ref<string | null>(null)
const values = ref<ReportValues>({})
const contact = ref('')
const missing = ref<string[]>([])
const sending = ref(false)
const failed = ref(false)
const done = ref(false)
const typed = ref('')
const body = useTemplateRef<HTMLElement>('body')
/** Correções desta página já respondidas, à espera do envio. */
const kept = shallowRef<Array<{ draft: ReportDraft; trail: ReportTarget[]; label: string }>>([])
/** Como a pessoa sabe, dito na primeira correção. */
const known = ref<ReportValues>({})
/** Fechou com correções por enviar. */
const leaving = ref(false)
/** Quantas vão num envio só; o servidor aceita `MAX_REPORTS`. */
const MOST = 14

function reset(next: ReportTarget | null) {
  about.value = next
  trail.value = []
  contact.value = ''
  done.value = false
  kept.value = []
  known.value = {}
  leaving.value = false
  openForm(next && !reasonsFor(next, t).length ? '' : null)
}
function openForm(value: string | null) {
  reason.value = value
  values.value = { ...known.value }
  missing.value = []
  failed.value = false
}
watch(
  () => props.target,
  (value) => {
    if (!value) return
    typed.value = ''
    reset(value === 'find' ? null : value)
    void load().catch(() => null)
  },
)
/** A próxima tela entra pela direita e recebe o foco. */
function slide(from = 28) {
  void nextTick(() => {
    animate(
      body.value,
      [
        { transform: `translateX(${from}px)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 300 },
    )
    document.getElementById('report-title')?.focus({ preventScroll: true })
  })
}

/* ---------- qual página ---------- */

type Page = { item: Item } | { organization: Organization }
const keyOf = (entry: Page) => ('item' in entry ? entry.item.key : entry.organization.slug)
const nameOf = (entry: { item?: Item; organization?: Organization }) => entry.item?.name ?? organizationName(entry.organization, lang)
const detailOf = (entry: Page) => {
  if (!('item' in entry)) return organizationShort(entry.organization, lang)
  const organization = organizationName(directory.value.organizations.get(entry.item.organization), lang)
  return entry.item.kind === 'diocese' || !entry.item.city ? organization : `${cityLabel(entry.item, directory.value, '')} · ${organization}`
}
const pages = computed<Page[]>(() => {
  const key = normalize(typed.value)
  const organizations = [...directory.value.organizations.values()].filter((organization) => !organization.independent)
  if (!key) {
    if (!directory.value.items.length) return organizations.map((organization) => ({ organization }))
    const open = sheet.value?.kind === 'item' ? sheet.value.key : focusItem(page.value, directory.value)?.key
    return directory.value.items
      .filter((item) => item.key === open || saved.value.has(item.key))
      .sort((a, b) => Number(b.key === open) - Number(a.key === open))
      .slice(0, 4)
      .map((item) => ({ item }))
  }
  const words = key.split(' ')
  const items = directory.value.items
    .filter((item) => {
      const text = normalize(`${item.name} ${item.city ?? ''} ${item.church?.address ?? ''}`)
      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => Number(normalize(b.name).startsWith(key)) - Number(normalize(a.name).startsWith(key)) || a.name.localeCompare(b.name))
  return [
    ...items.map((item) => ({ item })),
    ...organizations
      .filter((entry) => normalize(organizationName(entry, lang)).includes(key) || normalize(organizationShort(entry, lang)).startsWith(key))
      .map((organization) => ({ organization })),
  ].slice(0, 8)
})
function pickPage(entry: Page) {
  reset('item' in entry ? { field: entry.item.kind === 'diocese' ? 'page' : 'church', item: entry.item } : { field: 'page', organization: entry.organization })
  slide()
}

/* ---------- o que está errado ---------- */

const asksTime = computed(() => about.value?.field === 'schedule' && about.value.item && !worshipServices(about.value.item).length)
const reasons = computed(() => (about.value ? reasonsFor(about.value, t) : []))
const reasonLabel = computed(() => reasons.value.find((option) => option.value === reason.value)?.label)
const today = computed(() => (about.value ? currentText(about.value, directory.value, t, lang) : ''))
/** Nas escolhas de assunto não há um campo só para mostrar; no que a página não diz, só atrapalha. */
const showsToday = computed(() => about.value && !asksTime.value && !['church', 'profile', 'page', 'quiz'].includes(about.value.field))
const title = computed(() => {
  if (leaving.value) return t.report.unsent
  if (!about.value) return t.report.which
  if (done.value) return t.report.thanks
  if (reason.value !== null) return ['closed', 'no-book'].includes(reason.value) ? t.report.ask.closedTitle : t.report.ask.title
  if (kept.value.length) return t.report.more
  return about.value.field === 'quiz' ? t.report.quizQuestion : asksTime.value ? t.report.knowTime : t.report.question
})
function choose(value: string) {
  if (!about.value) return
  const subject = subjectOf(about.value.field, value)
  if (subject) {
    trail.value = [...trail.value, about.value]
    about.value = { ...about.value, field: subject }
    openForm(reasonsFor(about.value, t).length ? null : '')
  } else openForm(value)
  slide()
}
const canGoBack = computed(() => !done.value && !leaving.value && (Boolean(reason.value) || trail.value.length > 0))
function back() {
  // Do motivo volta à lista de motivos; dela, ao assunto anterior.
  if (!reason.value) {
    about.value = trail.value.at(-1)!
    trail.value = trail.value.slice(0, -1)
  }
  openForm(null)
  slide(-28)
}

/* ---------- como é o certo ---------- */

const draft = computed(() => about.value && { ...about.value, reason: reason.value ?? '', values: values.value })
const questions = computed(() => (draft.value && reason.value !== null ? withoutHow(questionsFor(draft.value, directory.value, t, lang), known.value) : []))
function answer(id: string, value: string[]) {
  values.value = { ...values.value, [id]: value }
  missing.value = missing.value.filter((entry) => entry !== id)
}
/** Quem sabe do erro, mas não do certo, conta o que viu. */
const unknown = computed(() => Boolean(values.value.unknown?.length))
function toggleUnknown() {
  values.value = { ...values.value, unknown: unknown.value ? [] : ['yes'] }
  missing.value = []
}
const address = computed(() => {
  const { item, organization } = about.value ?? {}
  return item ? itemLink(item) : organization ? link({ view: 'organization', slug: organization.slug }) : route.path
})
/** Leva a pessoa ao que falta responder. */
async function isComplete() {
  missing.value = missingFrom(questions.value, values.value)
  if (!missing.value.length) return true
  await nextTick()
  const first = body.value?.querySelector<HTMLElement>(`[data-question="${missing.value[0]}"]`)
  first?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  first?.querySelector<HTMLElement>('button, input, select, textarea')?.focus({ preventScroll: true })
  return false
}
function keep() {
  if (!draft.value || !about.value) return
  const label = [t.report.fields[about.value.field], reasonLabel.value].filter(Boolean).join(': ')
  kept.value = [...kept.value, { draft: draft.value, trail: trail.value, label }]
  if (!known.value.how) known.value = howOf(values.value)
}
/** Volta aos assuntos da mesma página; tudo o que a pessoa já respondeu vai junto no fim. */
function openPage() {
  if (!about.value) return
  about.value = wholePage(about.value)
  trail.value = []
  done.value = false
  openForm(null)
  slide()
}
async function another() {
  if (sending.value || !(await isComplete())) return
  keep()
  openPage()
}
function drop(index: number) {
  kept.value = kept.value.filter((_, position) => position !== index)
  if (kept.value.length) return
  // Sem nenhuma guardada, volta a perguntar como a pessoa sabe.
  known.value = {}
  leaving.value = false
}
function close() {
  if (!kept.value.length || leaving.value || sending.value) return emit('close')
  leaving.value = true
  slide()
}
async function send() {
  if (sending.value) return
  const open = !leaving.value && reason.value !== null
  if (open && !(await isComplete())) return
  const last = open && draft.value ? [{ draft: draft.value, trail: trail.value }] : []
  const all = [...kept.value, ...last]
  if (!all.length) return
  sending.value = true
  failed.value = false
  try {
    const pt = await loadText('pt')
    const reports = all.map((entry) => reportBody({ ...entry.draft, contact: contact.value }, directory.value, address.value, lang, pt))
    await $fetch('/api/submissions/report', { method: 'POST', body: reports.length > 1 ? { reports } : reports[0] })
    for (const entry of all) for (const target of [...entry.trail, entry.draft]) remember(reportId(target))
    if (!known.value.how) known.value = howOf(last[0]?.draft.values ?? {})
    kept.value = []
    leaving.value = false
    done.value = true
    slide()
  } catch {
    failed.value = true
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <DirSheet :open="Boolean(props.target)" name="report" short :content-key="`${about?.field ?? 'find'}-${reason}-${done}-${leaving}`" @close="close">
    <DirSheetHeader name="report" @close="close">
      <template #label>{{ about ? [t.report.fields[about.field], reasonLabel].filter(Boolean).join(': ') : t.report.title }}</template>
      <template #title>{{ title }}</template>
      <p v-if="about">{{ nameOf(about) }}</p>
      <p v-else-if="directory.items.length" id="report-hint">{{ t.report.whichHint }}</p>
    </DirSheetHeader>

    <div ref="body" class="fc fer">
      <template v-if="leaving">
        <p>{{ t.report.unsentText }}</p>
        <DirReportKept :labels="kept.map(({ label }) => label)" @drop="drop" />
      </template>

      <template v-else-if="!about">
        <div v-if="directory.items.length" class="qli">
          <DirIcon name="search" /><input
            id="qle"
            v-model="typed"
            type="search"
            autofocus
            autocomplete="off"
            enterkeyhint="search"
            aria-labelledby="report-title"
            aria-describedby="report-hint"
          />
        </div>
        <ul class="eop ql" aria-live="polite">
          <li v-for="entry in pages" :key="keyOf(entry)">
            <button type="button" @click="pickPage(entry)">
              <span
                >{{ nameOf(entry) }}<small>{{ detailOf(entry) }}</small></span
              ><DirIcon name="next" />
            </button>
          </li>
          <li v-if="typed.trim().length > 2 && !pages.length" class="qln">
            <p>{{ t.report.whichNothing }}</p>
            <NuxtLink class="bt p1" :to="link({ view: 'add' })" @click="emit('close')"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
          </li>
        </ul>
      </template>

      <p v-else-if="done" class="efe">
        <span><DirIcon name="check" /></span>{{ t.report.thanksText }}
      </p>

      <template v-else>
        <DirReportKept v-if="kept.length" :labels="kept.map(({ label }) => label)" @drop="drop" />
        <div v-if="showsToday" class="hojm">
          <span>{{ t.report.today }}</span>
          <p class="dir-lines">{{ today || t.church.nothing }}</p>
        </div>
        <ul v-if="reason === null" class="eop">
          <li v-for="option in reasons" :key="option.value">
            <button type="button" @click="choose(option.value)">
              <span>{{ option.label }}</span><DirIcon name="next" />
            </button>
          </li>
        </ul>
        <form v-else id="report-form" class="frm" novalidate @submit.prevent="send">
          <DirReportQuestion
            v-for="question in questions"
            :key="question.id"
            :question="question"
            :missing="missing.includes(question.id)"
            :model-value="valueOf(question, values)"
            @update:model-value="answer(question.id, $event)"
          />
          <button v-if="mayNotKnow({ reason })" type="button" class="lk" @click="toggleUnknown">
            {{ unknown ? t.report.ask.known : t.report.ask.unknown }}
          </button>
          <div class="cp">
            <label for="report-email"
              >{{ t.report.email }} <span>{{ t.report.optional }}</span></label
            >
            <input
              id="report-email"
              v-model="contact"
              type="email"
              inputmode="email"
              autocomplete="email"
              autocapitalize="none"
              maxlength="200"
              aria-describedby="report-email-hint"
            />
            <p id="report-email-hint" class="mut peq">{{ t.report.emailHint }}</p>
          </div>
        </form>
      </template>
      <p v-if="failed" class="er" role="alert">{{ t.report.failed }}</p>
    </div>
    <div v-if="done || leaving || canGoBack || reason !== null || kept.length" class="pef" :class="{ mult: reason !== null && !done && !leaving }">
      <button v-if="!done && !leaving && reason !== null && kept.length < MOST" type="button" class="mais" :disabled="sending" @click="another">
        <DirIcon name="plus" /><span
          >{{ t.report.another }} <small>{{ t.report.anotherHint }}</small></span
        >
      </button>
      <button v-if="leaving" type="button" class="bt p3" @click="emit('close')">{{ t.report.discard }}</button>
      <button v-else-if="canGoBack" type="button" class="bt p3" @click="back">{{ t.add.back }}</button>
      <template v-if="done">
        <button type="button" class="bt p3" @click="emit('close')">{{ t.report.close }}</button>
        <button type="button" class="bt p1" @click="openPage">{{ t.report.oneMore }}</button>
      </template>
      <button v-else-if="!leaving && reason !== null" type="submit" form="report-form" class="bt p1" :disabled="sending">
        {{ sending ? t.report.sending : kept.length ? t.report.sendAll(kept.length + 1) : t.report.send }}
      </button>
      <button v-else-if="kept.length" type="button" class="bt p1" :disabled="sending" @click="send">
        {{ sending ? t.report.sending : t.report.sendAll(kept.length) }}
      </button>
    </div>
  </DirSheet>
</template>
