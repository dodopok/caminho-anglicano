<script setup lang="ts">
import OrdoAudioBatchReceipt from './AudioBatchReceipt.vue'
import OrdoAudioBookMultiPicker from './AudioBookMultiPicker.vue'
import OrdoAudioGenerationReceipt from './AudioGenerationReceipt.vue'
import OrdoCorpusPicker from './CorpusPicker.vue'
import OrdoIcon from './Icon.vue'
import { useAudioApi } from '../../composables/useAudioApi'
import { useAudioStore } from '../../composables/useAudioStore'
import { useOrdoApi } from '../../composables/useOrdoApi'
import { usePortalQuery } from '../../composables/usePortalQuery'
import { errorText, isNotDeployed } from '../../composables/useReport'
import { useUsageApi } from '../../composables/useUsageApi'
import { toDateInput } from '../../utils/period'
import { OFFICE_META } from '../../utils/series'
import { alreadyRunning, plural, runningNowCount, spanLabel } from '../../utils/audio'
import { confirmText, parseCodes } from '../../utils/audioBatch'
import type { AudioCatalogTranslation } from '../../types/dashboard'
import type { AudioBatchEstimate, AudioBatchRequest, AudioEstimateDetail } from '../../types/audio'

// "Nova geração", three steps: what to narrate (the offices of a period, or
// a whole book), its scope (one book or several), and the receipt to
// confirm. Nothing is bought before the last button, which says the amount.
// Several books go to the API as one batch, which runs them one after the
// other; one book keeps the one-book routes it always used.
const store = useAudioStore()
const api = useAudioApi()
const ordo = useOrdoApi()
const query = usePortalQuery()
const usage = useUsageApi()

const DEFAULT_OFFICES = ['morning', 'midday', 'evening', 'compline']
const draft = store.draft.value || {}
store.draft.value = null

const mode = ref<'office' | 'catalog'>(draft.mode || 'office')
const step = ref<1 | 2 | 3>(draft.step || (store.book.value || query.values.value.livros ? 2 : 1))
const startDate = ref(draft.start_date || toDateInput(new Date()))
const days = ref(draft.days || 28)
const offices = ref<string[]>(draft.offices || [])

// The books and the Bible live in the URL, so a reload keeps the scope: one
// book in `livro` (as it always was), several in `livros`.
const fallbackBook = () => draft.prayer_book_code || store.books.value.find(book => book.is_recommended)?.code || store.books.value[0]?.code || ''
const fromUrl = () => {
  const several = parseCodes(query.values.value.livros)
  if (several.length) return several
  const one = store.book.value || draft.prayer_book_code
  return one ? [one] : []
}
const selected = ref<string[]>(fromUrl())
// Until someone picks, an empty selection means the recommended book.
let picked = selected.value.length > 0
watch(() => store.books.value, () => {
  if (!picked && !selected.value.length && fallbackBook()) selected.value = [fallbackBook()]
}, { immediate: true })
const choose = (codes: string[]) => {
  picked = true
  selected.value = codes
}
watch(selected, (codes, before) => {
  const keepBible = codes.length === 1 && before?.length === 1 && codes[0] === before[0]
  store.setParams({
    livro: codes.length === 1 ? codes[0]! : null,
    livros: codes.length > 1 ? codes.join(',') : null,
    biblia: keepBible ? store.bible.value || null : null
  })
})
const multi = computed(() => selected.value.length > 1)
const bookCode = computed(() => selected.value.length === 1 ? selected.value[0]! : '')
const bible = computed({
  get: () => multi.value ? '' : store.bible.value,
  set: value => store.setParams({ biblia: value || null })
})

const book = computed(() => store.bookOf(bookCode.value))
// Several books: every office any of them prays; each book narrates the ones it has.
const officeOptions = computed(() => {
  if (!multi.value) return book.value?.available_offices?.length ? book.value.available_offices : DEFAULT_OFFICES
  const union = selected.value.flatMap(code => store.bookOf(code)?.available_offices || DEFAULT_OFFICES)
  return DEFAULT_OFFICES.filter(office => union.includes(office)).concat([...new Set(union)].filter(office => !DEFAULT_OFFICES.includes(office)))
})
watch(officeOptions, allowed => {
  const kept = offices.value.filter(office => allowed.includes(office))
  offices.value = kept.length ? kept : [...allowed]
}, { immediate: true })

const toggleOffice = (office: string) => {
  if (offices.value.includes(office)) {
    if (offices.value.length > 1) offices.value = offices.value.filter(item => item !== office)
  } else offices.value = [...offices.value, office]
}

// --- Bibles and corpora ------------------------------------------------------
const translations = ref<AudioCatalogTranslation[]>([])
const translationsLoading = ref(false)
const translationsError = ref<string | null>(null)
const corpora = ref<string[]>([])
const textsOnly = ref(false)
/** Several books: every corpus each book reads (the default), only the books' texts, or the ones chosen. */
const everyCorpus = ref(true)
let translationsRequest = 0
// Several books: the corpora any of them reads, each saying how many read it.
const mergeTranslations = (lists: AudioCatalogTranslation[][]) => {
  const merged = new Map<string, AudioCatalogTranslation & { readers: number }>()
  lists.flat().forEach(item => {
    const current = merged.get(item.code)
    merged.set(item.code, current ? { ...current, readers: current.readers + 1 } : { ...item, readers: 1 })
  })
  return [...merged.values()].map(item => ({
    ...item,
    full_name: `${item.full_name || item.name} · ${item.readers === lists.length ? `todos os ${lists.length} livros` : `${item.readers} de ${lists.length} livros`}`
  }))
}
const loadTranslations = async () => {
  const id = ++translationsRequest
  translations.value = []
  corpora.value = []
  textsOnly.value = false
  everyCorpus.value = true
  translationsError.value = null
  const codes = [...selected.value]
  if (!codes.length) return
  translationsLoading.value = true
  try {
    const responses = await Promise.all(codes.map(code => ordo.fetchAudioCatalogTranslations(code)))
    const lists = responses.map(response => response.translations || [])
    if (id === translationsRequest) translations.value = codes.length > 1 ? mergeTranslations(lists) : lists[0] || []
  } catch (error) {
    if (id === translationsRequest) translationsError.value = errorText(error) || 'erro desconhecido'
  } finally {
    if (id === translationsRequest) translationsLoading.value = false
  }
}
watch(() => selected.value.join(','), () => { void loadTranslations() }, { immediate: true })
watch([corpora, textsOnly], ([codes, texts]) => { if (codes.length || texts) everyCorpus.value = false })
const chooseEveryCorpus = () => {
  everyCorpus.value = true
  corpora.value = []
  textsOnly.value = false
}

// --- Most used books (Uso → livros) ----------------------------------------------
const ranking = ref<string[]>([])
const rankingLoading = ref(false)
const loadRanking = async () => {
  rankingLoading.value = true
  try {
    const end = new Date()
    const start = new Date(end)
    start.setDate(start.getDate() - 29)
    const response = await usage.breakdown({ start_date: toDateInput(start), end_date: toDateInput(end) }, 'book')
    ranking.value = [...(response?.rows || [])]
      .filter(row => row.value)
      .sort((a, b) => b.count - a.count)
      .map(row => String(row.value))
  } catch {
    // Without the ranking the shortcut follows the catalogue's order and says so.
    ranking.value = []
  } finally {
    rankingLoading.value = false
  }
}
onMounted(() => { void loadRanking() })
const languageProviders = computed(() => Object.fromEntries((store.provider.data?.profiles || [])
  .filter(profile => profile.language && profile.provider)
  .map(profile => [profile.language!, profile.provider!])))
const bibles = computed(() => translations.value.filter(item => item.kind === 'bible'))
const bibleName = computed(() => bibles.value.find(item => item.code === bible.value)?.name || (bible.value ? bible.value.toUpperCase() : 'Bíblia padrão'))

// --- Estimate and order --------------------------------------------------------
const estimate = ref<AudioEstimateDetail | null>(null)
const busy = ref(false)
const error = ref<string | null>(null)
/** The identical generation already running (409): a run to open, not an error. */
const duplicate = ref<{ id: number | string | null } | null>(null)

// The API refuses a twin of a running generation and names it.
const failed = (caught: unknown, fallback: string) => {
  const twin = alreadyRunning(caught)
  if (twin) {
    if (twin.operation) store.track(twin.operation)
    duplicate.value = { id: twin.id }
    return
  }
  error.value = errorText(caught) || fallback
}
const openDuplicate = () => {
  if (duplicate.value?.id !== null && duplicate.value?.id !== undefined) store.go('execucoes', { execucao: duplicate.value.id })
  else store.go('execucoes')
}

// Other generations sharing the worker right now.
const runningNow = computed(() => runningNowCount(estimate.value, store.summary.data?.active_operations, store.runs.value))

const generation = () => ({
  prayer_book_code: bookCode.value,
  start_date: startDate.value,
  days: Math.min(Math.max(Number(days.value) || 1, 1), 31),
  offices: [...offices.value],
  preferences: bible.value ? { bible_version: bible.value } : {}
})

const runEstimate = async () => {
  if (busy.value) return
  busy.value = true
  error.value = null
  try {
    estimate.value = (await api.estimate(generation())).estimate
    step.value = 3
  } catch (caught) {
    estimate.value = null
    error.value = errorText(caught) || 'Não foi possível calcular.'
  } finally {
    busy.value = false
  }
}

const submit = async (budget: number | null) => {
  // A second click while the order is on its way does nothing.
  if (busy.value) return
  busy.value = true
  error.value = null
  duplicate.value = null
  try {
    const response = await api.enqueueGeneration({ ...generation(), ...(budget ? { character_budget: budget } : {}) })
    store.track(response.operation)
    store.go('execucoes', { execucao: response.operation.id })
  } catch (caught) {
    failed(caught, 'Não foi possível enfileirar.')
  } finally {
    busy.value = false
  }
}

const catalogReady = computed(() => textsOnly.value || corpora.value.length > 0 || (multi.value && everyCorpus.value))
const enqueueCatalog = async (dryRun: boolean) => {
  if (!catalogReady.value || busy.value) return
  busy.value = true
  error.value = null
  duplicate.value = null
  try {
    const response = await api.enqueueCatalog({ prayer_book_code: bookCode.value, dry_run: dryRun, translations: textsOnly.value ? [] : [...corpora.value] })
    store.track(response.operation)
    store.go('execucoes', { execucao: response.operation.id })
  } catch (caught) {
    failed(caught, 'Não foi possível enfileirar.')
  } finally {
    busy.value = false
  }
}

// --- Several books -----------------------------------------------------------------
const batchEstimate = ref<AudioBatchEstimate | null>(null)
const batchRefused = ref<Array<{ prayer_book_code: string; error?: string }>>([])
const batchRequest = (extra: Partial<AudioBatchRequest> = {}): AudioBatchRequest => {
  if (mode.value === 'office') {
    const { start_date, days: span, offices: chosen } = generation()
    return { kind: 'generate_office', prayer_book_codes: [...selected.value], start_date, days: span, offices: chosen, ...extra }
  }
  const translations = everyCorpus.value && !textsOnly.value && !corpora.value.length
    ? {}
    : { translations: textsOnly.value ? [] : [...corpora.value] }
  return { kind: 'generate_catalog', prayer_book_codes: [...selected.value], ...translations, ...extra }
}
const notYet = 'Vários livros de uma vez chegam com a próxima versão da API. Por enquanto, escolha um livro.'

const runBatchEstimate = async () => {
  if (busy.value || !selected.value.length) return
  busy.value = true
  error.value = null
  batchRefused.value = []
  try {
    batchEstimate.value = (await api.estimateBatch(batchRequest())).estimate
    step.value = 3
  } catch (caught) {
    batchEstimate.value = null
    error.value = isNotDeployed(caught) ? notYet : errorText(caught) || 'Não foi possível calcular.'
  } finally {
    busy.value = false
  }
}

const submitBatch = async ({ budget, dryRun }: { budget: number | null; dryRun: boolean }) => {
  if (busy.value || !batchEstimate.value) return
  if (!window.confirm(confirmText(batchEstimate.value, { dryRun }))) return
  busy.value = true
  error.value = null
  batchRefused.value = []
  try {
    const extra: Partial<AudioBatchRequest> = { ...(budget ? { character_budget: budget } : {}), ...(mode.value === 'catalog' ? { dry_run: dryRun } : {}) }
    const response = await api.enqueueBatch(batchRequest(extra))
    const created = response.books.filter(item => item.status === 'created' && item.operation)
    created.forEach(item => store.track(item.operation!))
    store.noteBatch(response)
    if (response.batch) store.go('execucoes', { lote: response.batch.id })
  } catch (caught) {
    const payload = (caught as { payload?: { books?: Array<{ prayer_book_code: string; status: string; error?: string }> } }).payload
    if (payload?.books?.length) batchRefused.value = payload.books.filter(item => item.status !== 'created')
    else error.value = isNotDeployed(caught) ? notYet : errorText(caught) || 'Não foi possível enfileirar.'
  } finally {
    busy.value = false
  }
}

const batchTitleText = computed(() => mode.value === 'office'
  ? `Ofícios de ${spanLabel(startDate.value, Number(days.value) || 1)} em ${plural(selected.value.length, 'livro', 'livros')}`
  : `O livro inteiro de ${plural(selected.value.length, 'livro', 'livros')}`)
const batchText = computed(() => mode.value === 'office'
  ? `${officeNames.value} · cada livro com a sua Bíblia padrão · só o que falta é narrado.`
  : everyCorpus.value && !corpora.value.length && !textsOnly.value
    ? 'Textos, coletas, saltério e todas as Bíblias que cada livro lê.'
    : textsOnly.value ? 'Só os textos, coletas e saltério de cada livro, sem Bíblia.' : `Textos, coletas, saltério e ${corpora.value.map(code => code.toUpperCase()).join(', ')} onde o livro as lê.`)

// A link that opened the wizard on the receipt ("Gerar o que falta") asks
// for the estimate once the books (and so the book's offices) are known.
onMounted(() => {
  if (step.value !== 3 || mode.value !== 'office') return
  const known = () => store.books.value.length > 0 || !store.loading.value
  if (known()) {
    void runEstimate()
    return
  }
  const stop = watch(known, ready => {
    if (!ready) return
    stop()
    void runEstimate()
  })
})

// --- Words ---------------------------------------------------------------------
const officeNames = computed(() => {
  const names = offices.value.map(office => OFFICE_META[office]?.label || office)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0] || ''
})
const booksLine = computed(() => multi.value ? plural(selected.value.length, 'livro', 'livros') : bookCode.value)
const scopeLine = computed(() => mode.value === 'catalog'
  ? `${booksLine.value} · ${textsOnly.value ? 'só textos' : corpora.value.length ? corpora.value.map(code => code.toUpperCase()).join(', ') : multi.value && everyCorpus.value ? 'todas as Bíblias' : 'escolha as Bíblias'}`
  : `${booksLine.value} · ${bible.value ? bibleName.value : 'Bíblia padrão'} · ${days.value} ${Number(days.value) === 1 ? 'dia' : 'dias'} · ${offices.value.length} ${offices.value.length === 1 ? 'ofício' : 'ofícios'}`)
const receiptTitle = computed(() => `Ofícios de ${spanLabel(startDate.value, Number(days.value) || 1)} no ${store.bookName(bookCode.value)}, com a ${bible.value ? bibleName.value : 'Bíblia padrão'}`)
const receiptText = computed(() => `${officeNames.value} · cada dia montado como o leitor vai abrir · só o que falta é narrado.`)

const steps = computed(() => [
  { n: 1, title: 'O que narrar', detail: mode.value === 'office' ? 'Ofícios de um período' : 'Livro inteiro' },
  { n: 2, title: 'Escopo', detail: step.value > 1 ? scopeLine.value : 'livros, Bíblia e dias' },
  { n: 3, title: mode.value === 'office' ? 'Conferir e confirmar' : 'Simular ou gerar', detail: mode.value === 'office' ? 'custo, limite e provedor' : 'a simulação mostra o custo' }
])
const goStep = (n: number) => { if (n < step.value) step.value = n as 1 | 2 | 3 }
const chooseMode = (value: 'office' | 'catalog') => {
  mode.value = value
  step.value = 2
}
</script>

<template>
  <ol class="op-stepper" aria-label="Passos">
    <li v-for="item in steps" :key="item.n" :class="{ 'is-done': item.n < step, 'is-on': item.n === step }">
      <button type="button" :disabled="item.n >= step" :aria-current="item.n === step ? 'step' : undefined" @click="goStep(item.n)">
        <b><OrdoIcon v-if="item.n < step" name="check" :size="14" /><template v-else>{{ item.n }}</template></b>
        <span>{{ item.title }}<small>{{ item.detail }}</small></span>
      </button>
    </li>
  </ol>

  <section v-if="step === 1" class="op-grid" style="--op-min: 280px" aria-label="O que narrar">
    <button type="button" class="op-card op-panel op-audio-choice" :class="{ 'is-on': mode === 'office' }" @click="chooseMode('office')">
      <span class="op-eyebrow">Ofícios de um período</span>
      <strong class="op-display">Os ofícios de alguns dias</strong>
      <span class="op-muted">Monta cada dia como o leitor vai abrir, na Bíblia escolhida, e narra só o que falta. Até 31 dias por vez, de um ou vários livros.</span>
    </button>
    <button type="button" class="op-card op-panel op-audio-choice" :class="{ 'is-on': mode === 'catalog' }" @click="chooseMode('catalog')">
      <span class="op-eyebrow">Livro inteiro</span>
      <strong class="op-display">Tudo o que o livro pode ler</strong>
      <span class="op-muted">Textos, coletas, saltério e as Bíblias escolhidas, independente de data, de um ou vários livros. Simule primeiro: a simulação não compra nada.</span>
    </button>
  </section>

  <section v-else-if="step === 2 && mode === 'office'" class="op-card op-panel">
    <div class="op-panel__heading">
      <p class="op-eyebrow">Escopo</p>
      <h2>Quais ofícios narrar</h2>
      <p>Reaproveita os clips que já existem e só narra o que falta.</p>
    </div>
    <OrdoAudioBookMultiPicker :model-value="selected" :books="store.books.value" :ranking="ranking" :ranking-loading="rankingLoading" :providers="languageProviders" :disabled="!store.books.value.length" @update:model-value="choose" />
    <div class="op-audio-form" style="margin-top: 16px">
      <label v-if="!multi" class="op-label op-audio-form__wide">Bíblia das leituras
        <select v-model="bible" class="op-field">
          <option value="">Padrão do livro</option>
          <option v-for="item in bibles" :key="item.code" :value="item.code">{{ item.name }} · {{ item.full_name || item.code }}</option>
        </select>
      </label>
      <p v-else class="op-note op-audio-form__wide" style="margin: 0">Cada livro com a sua Bíblia padrão. Para outra Bíblia, gere um livro por vez.</p>
      <label class="op-label">Data inicial
        <input v-model="startDate" class="op-field" type="date">
      </label>
      <label class="op-label">Dias
        <input v-model.number="days" class="op-field" type="number" min="1" max="31">
      </label>
    </div>
    <fieldset class="op-audio-offices">
      <legend class="op-label">Ofícios</legend>
      <button v-for="office in officeOptions" :key="office" type="button" class="op-chip" :class="{ 'is-on': offices.includes(office) }" :aria-pressed="offices.includes(office)" @click="toggleOffice(office)">{{ OFFICE_META[office]?.label || office }}</button>
    </fieldset>
    <p v-if="multi" class="op-note" style="margin: 0">Um livro sem algum dos ofícios escolhidos narra só os que tem.</p>
    <p v-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }}</p>
    <div class="op-flex" style="justify-content: flex-end">
      <button type="button" class="op-btn" @click="step = 1">Voltar</button>
      <button type="button" class="op-btn op-btn--primary" :disabled="busy || !selected.length" @click="multi ? runBatchEstimate() : runEstimate()">{{ busy ? 'Calculando…' : 'Conferir custo' }} <OrdoIcon v-if="!busy" name="arrow" :size="16" /></button>
    </div>
  </section>

  <section v-else-if="step === 2" class="op-card op-panel">
    <div class="op-panel__heading">
      <p class="op-eyebrow">Livro inteiro</p>
      <h2>Tudo o que o livro pode ler</h2>
      <p>Todo texto, coleta, saltério e corpus bíblico que o livro pode ler, independente de data.</p>
    </div>
    <OrdoAudioBookMultiPicker :model-value="selected" :books="store.books.value" :ranking="ranking" :ranking-loading="rankingLoading" :providers="languageProviders" :disabled="!store.books.value.length" @update:model-value="choose" />
    <button v-if="multi" type="button" role="checkbox" class="op-audio-every" :aria-checked="everyCorpus && !corpora.length && !textsOnly" @click="chooseEveryCorpus">
      <span class="op-audio-every__box" aria-hidden="true"><OrdoIcon v-if="everyCorpus && !corpora.length && !textsOnly" name="check" :size="13" :stroke-width="3" /></span>
      <span><strong>Todas as Bíblias que cada livro lê</strong><small>Cada livro narra as suas. Ou escolha abaixo: uma Bíblia vale para os livros que a leem, e os outros ficam só com os textos.</small></span>
    </button>
    <OrdoCorpusPicker v-model="corpora" v-model:texts-only="textsOnly" :corpora="translations" :loading="translationsLoading" :error="translationsError" />
    <p class="op-note">A contagem percorre corpora inteiros e roda em segundo plano. A simulação não compra nada: ela relata quantos clips faltariam e quanto custariam.</p>
    <p v-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }}</p>
    <p v-if="duplicate" class="op-inline-note" role="status"><OrdoIcon name="info" :size="18" /><span style="flex: 1">Já tem uma geração igual rodando</span><button type="button" class="op-link" @click="openDuplicate">Ver a execução</button></p>
    <div v-if="multi" class="op-flex" style="justify-content: flex-end">
      <button type="button" class="op-btn" @click="step = 1">Voltar</button>
      <button type="button" class="op-btn op-btn--primary" :disabled="busy || !catalogReady" @click="runBatchEstimate">{{ busy ? 'Conferindo…' : 'Conferir os livros' }} <OrdoIcon v-if="!busy" name="arrow" :size="16" /></button>
    </div>
    <div v-else class="op-flex" style="justify-content: flex-end">
      <button type="button" class="op-btn" @click="step = 1">Voltar</button>
      <button type="button" class="op-btn" :disabled="busy || !catalogReady || !bookCode" @click="enqueueCatalog(true)">{{ busy ? 'Enfileirando…' : 'Simular catálogo' }}</button>
      <button type="button" class="op-btn op-btn--primary" :disabled="busy || !catalogReady || !bookCode" @click="enqueueCatalog(false)">Gerar catálogo <OrdoIcon name="arrow" :size="16" /></button>
    </div>
    <p v-if="!catalogReady && !translationsLoading" class="op-note" style="text-align: right">Escolha ao menos uma Bíblia ou “Só os textos do livro”.</p>
  </section>

  <template v-else-if="step === 3 && multi">
    <OrdoAudioBatchReceipt
      v-if="batchEstimate"
      :estimate="batchEstimate"
      :title="batchTitleText"
      :description="batchText"
      :busy="busy"
      :error="error"
      :running-now="runningNowCount(batchEstimate, store.summary.data?.active_operations, store.runs.value)"
      :refused="batchRefused"
      @back="step = 2"
      @scope="step = 2"
      @submit="submitBatch"
    />
    <span v-else-if="busy" class="op-skeleton" style="height: 420px" aria-hidden="true" />
    <p v-else-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }} <button type="button" class="op-btn op-btn--small" @click="step = 2">Voltar</button></p>
  </template>

  <template v-else-if="step === 3">
    <OrdoAudioGenerationReceipt
      v-if="estimate"
      :estimate="estimate"
      :title="receiptTitle"
      :description="receiptText"
      :start-date="startDate"
      :days="Number(days) || 1"
      :language="book?.language"
      :bible-name="bible ? bibleName : 'Bíblia padrão'"
      :busy="busy"
      :error="error"
      :running-now="runningNow"
      :duplicate="Boolean(duplicate)"
      @open-duplicate="openDuplicate"
      @back="step = 2"
      @scope="step = 2"
      @submit="submit"
    />
    <span v-else-if="busy" class="op-skeleton" style="height: 420px" aria-hidden="true" />
    <p v-else-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }} <button type="button" class="op-btn op-btn--small" @click="step = 2">Voltar</button></p>
  </template>
</template>

<style scoped>
.op-audio-every { display: flex; align-items: flex-start; gap: 10px; width: 100%; margin-top: 16px; padding: 10px 12px; border: 1px solid var(--op-hair); border-radius: 12px; background: var(--op-paper); color: var(--op-ink); cursor: pointer; text-align: left; }
.op-audio-every[aria-checked="true"] { border-color: var(--op-action); background: var(--op-wash); box-shadow: inset 0 0 0 1px var(--op-action); }
.op-audio-every:focus-visible { outline: 2px solid var(--op-action); outline-offset: 2px; }
.op-audio-every > span:last-child { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.op-audio-every strong { font-size: 13.5px; font-weight: 700; }
.op-audio-every small { color: var(--op-ink-faint); font-size: 12px; line-height: 1.35; }
.op-audio-every__box { display: grid; flex: 0 0 auto; width: 18px; height: 18px; margin-top: 1px; place-items: center; border: 1.5px solid rgba(13, 39, 68, .28); border-radius: 5px; background: var(--op-card); color: #fff; }
.op-audio-every[aria-checked="true"] .op-audio-every__box { border-color: var(--op-action); background: var(--op-action); }
</style>
