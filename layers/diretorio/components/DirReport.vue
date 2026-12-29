<script setup lang="ts">
import { cityLabel, organizationName, organizationShort, type Item } from '../lib/directory'
import { animate } from '../lib/motion'
import { capitalize, normalize } from '../lib/normalize'
import { bookFor, bookName } from '../lib/ordo'
import { currentText, detailFor, reasonsFor, reportBody, reportId, subjectOf, type ReportTarget } from '../lib/report'
import { byDay } from '../lib/schedule'
import { focusItem } from '../lib/seo'
import { loadText } from '../lib/text'
import type { Organization } from '../lib/types'

/** Avisar um erro em dois toques: o campo e o motivo. O detalhe vem depois e é opcional. */
const props = defineProps<{ target: ReportTarget | 'find' | null }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, load, saved, page, sheet, link, itemLink, notify } = useDirectory()
const route = useRoute()
const { remember } = useDirectoryReports()

/** Alvo do aviso: muda quando a pessoa escolhe a página ou o assunto dentro dela. */
const about = shallowRef<ReportTarget | null>(null)
const reason = ref<string | null>(null)
const sending = ref(false)
const failed = ref(false)
const detailText = ref('')
const detailChoice = ref<string | number | null>(null)
const time = ref('')
const contact = ref('')
const typed = ref('')
const body = useTemplateRef<HTMLElement>('body')

function reset(next: ReportTarget | null) {
  about.value = next
  reason.value = null
  failed.value = false
  detailText.value = ''
  detailChoice.value = null
  time.value = ''
  contact.value = ''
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
function slide() {
  void nextTick(() => {
    animate(
      body.value,
      [
        { transform: 'translateX(28px)', opacity: 0 },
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

/* ---------- o motivo, que já envia ---------- */

const asksTime = computed(() => about.value?.field === 'schedule' && about.value.item && !about.value.item.services.length)
const reasons = computed(() => (about.value ? reasonsFor(about.value, t) : []))
const today = computed(() => (about.value ? currentText(about.value, directory.value, t, lang) : ''))
const showsToday = computed(() => about.value && !asksTime.value && !['church', 'page', 'quiz'].includes(about.value.field))
const title = computed(() => {
  if (!about.value) return t.report.which
  if (reason.value) return t.report.thanks
  return about.value.field === 'quiz' ? t.report.quizQuestion : asksTime.value ? t.report.knowTime : t.report.question
})
const address = computed(() => {
  const { item, organization } = about.value ?? {}
  return item ? itemLink(item) : organization ? link({ view: 'organization', slug: organization.slug }) : route.path
})
async function send(value: string, extra: { detail?: string; contact?: string } = {}) {
  sending.value = true
  failed.value = false
  try {
    await $fetch('/api/submissions/report', { method: 'POST', body: reportBody({ ...about.value!, reason: value, ...extra }, address.value, lang, await loadText('pt')) })
    return true
  } catch {
    failed.value = true
    return false
  } finally {
    sending.value = false
  }
}
async function choose(value: string) {
  if (!about.value || sending.value) return
  const subject = subjectOf(about.value.field, value)
  if (subject) {
    about.value = { ...about.value, field: subject }
    return slide()
  }
  if (!(await send(value))) return
  remember(reportId(about.value))
  reason.value = value
  slide()
}

/* ---------- o detalhe, opcional ---------- */

const days = computed(() => (about.value?.item ? [...new Set(byDay(about.value.item).map((entry) => entry.day))] : []))
const detail = computed(() => {
  const kind = about.value && reason.value ? detailFor(reason.value, about.value.field) : null
  return kind === 'day' && days.value.length < 2 ? null : kind
})
const choices = computed<Array<{ value: string | number; label: string }>>(() => {
  const own = about.value?.item?.organization ?? about.value?.organization?.slug
  switch (detail.value) {
    case 'time':
      return t.days.short.map((label, value) => ({ value, label }))
    case 'day':
      return days.value.map((value) => ({ value, label: capitalize(t.days.long[value]!) }))
    case 'organization':
      return [...directory.value.organizations.values()]
        .filter((entry) => entry.slug !== own && !entry.independent && !entry.network)
        .map((entry) => ({ value: entry.slug, label: organizationShort(entry, lang) }))
    case 'book': {
      const current = bookFor(directory.value, own)?.book.code
      return [...directory.value.books.values()].filter((book) => book.code !== current).map((book) => ({ value: book.code, label: bookName(book, lang) }))
    }
    default:
      return []
  }
})
watch(detail, (kind) => {
  if (kind === 'time') detailChoice.value = days.value[0] ?? 0
})
/** Os dias em português: o primeiro aviso, que sempre vem antes do detalhe, já os trouxe. */
const DAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
/** O detalhe em palavras, em português, que é como a equipe lê. */
const answer = computed(() => {
  const choice = detailChoice.value
  switch (detail.value) {
    case 'time':
      return time.value && typeof choice === 'number' ? `${DAYS[choice]} às ${time.value}` : ''
    case 'day':
      return typeof choice === 'number' ? DAYS[choice]! : ''
    case 'organization':
      return organizationName(directory.value.organizations.get(String(choice)), 'pt')
    case 'book': {
      const book = directory.value.books.get(String(choice))
      return book ? bookName(book, 'pt') : ''
    }
    default:
      return detailText.value.trim()
  }
})
const hasMore = computed(() => Boolean(answer.value || contact.value.trim()))
async function finish() {
  if (hasMore.value) {
    if (!(await send(reason.value!, { detail: answer.value, contact: contact.value.trim() }))) return
    notify(t.report.detailsSent)
  }
  emit('close')
}
</script>

<template>
  <DirSheet :open="Boolean(props.target)" name="report" short :content-key="`${about?.field ?? 'find'}-${reason ?? ''}`" @close="emit('close')">
    <DirSheetHeader name="report" @close="emit('close')">
      <template #label>{{ about ? t.report.fields[about.field] : t.report.title }}</template>
      <template #title>{{ title }}</template>
      <p v-if="about">{{ nameOf(about) }}</p>
      <p v-else-if="directory.items.length" id="report-hint">{{ t.report.whichHint }}</p>
    </DirSheetHeader>

    <div ref="body" class="fc fer">
      <template v-if="!about">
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

      <template v-else-if="!reason">
        <div v-if="showsToday" class="hojm">
          <span>{{ t.report.today }}</span>
          <p class="dir-lines">{{ today || t.church.nothing }}</p>
        </div>
        <ul class="eop">
          <li v-for="option in reasons" :key="option.value">
            <button type="button" :disabled="sending" @click="choose(option.value)">
              <span>{{ option.label }}</span><DirIcon name="next" />
            </button>
          </li>
        </ul>
        <p v-if="sending" role="status" class="esp1"><DirSearching />{{ t.report.sending }}</p>
      </template>

      <template v-else>
        <p class="efe">
          <span><DirIcon name="check" /></span>{{ t.report.thanksText }}
        </p>
        <div v-if="detail" class="cp">
          <h3>{{ t.report.knowBetter }}</h3>
          <component
            :is="choices.length ? 'p' : 'label'"
            :id="choices.length ? 'report-detail' : undefined"
            :for="choices.length ? undefined : 'report-text'"
            class="lb"
            >{{ t.report.details[detail] }}</component
          >
          <div v-if="choices.length" class="dds" role="group" aria-labelledby="report-detail">
            <button
              v-for="choice in choices"
              :key="choice.value"
              type="button"
              class="chip"
              :aria-pressed="detailChoice === choice.value"
              @click="detailChoice = choice.value"
            >
              {{ choice.label }}
            </button>
          </div>
          <input v-if="detail === 'time'" v-model="time" type="time" :aria-label="t.report.details.time" />
          <input
            v-if="!choices.length"
            id="report-text"
            v-model="detailText"
            maxlength="800"
            :inputmode="detail === 'link' ? 'url' : undefined"
            :autocapitalize="detail === 'link' ? 'none' : undefined"
            :placeholder="detail === 'link' || detail === 'address' ? t.report.placeholders[detail] : ''"
          />
        </div>
        <div class="cp">
          <label for="report-email"
            >{{ t.report.email }} <span>{{ t.report.optional }}</span></label
          >
          <input id="report-email" v-model="contact" type="email" inputmode="email" autocomplete="email" autocapitalize="none" maxlength="200" />
          <p class="mut peq">{{ t.report.emailHint }}</p>
        </div>
      </template>
      <p v-if="failed" class="er" role="alert">{{ t.report.failed }}</p>
    </div>
    <div v-if="reason" class="pef">
      <button type="button" class="bt p1" :disabled="sending" @click="finish">
        {{ sending ? t.report.sending : hasMore ? t.report.send : t.report.close }}
      </button>
    </div>
  </DirSheet>
</template>
