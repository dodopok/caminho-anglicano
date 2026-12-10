<script setup lang="ts">
import OrdoIcon from './Icon.vue'
import OrdoLocBadge from './LocBadge.vue'
import { useAudioStore } from '../../composables/useAudioStore'
import { compact, number, plural, pricePerThousand, providerName, runningNowText, usd } from '../../utils/audio'
import { OFFICE_META } from '../../utils/series'
import { BILLING_LABELS, billingTone, bookCostText, hasPaid, paidTotal } from '../../utils/audioBatch'
import type { AudioBatchEstimate, AudioBatchEstimateBook } from '../../types/audio'

// The last step before ordering several books: per book, the voice that
// narrates its language and whether it is paid or free, what is missing and
// what it costs; per provider, the sums. The books run one after the other.
const props = defineProps<{
  estimate: AudioBatchEstimate
  title: string
  description: string
  busy?: boolean
  error?: string | null
  runningNow?: number
  /** Books the API refused when the order went out (a twin already running). */
  refused?: Array<{ prayer_book_code: string; error?: string }>
}>()

const emit = defineEmits<{ back: []; scope: []; submit: [options: { budget: number | null; dryRun: boolean }] }>()

const store = useAudioStore()
const catalog = computed(() => props.estimate.kind === 'generate_catalog')
const runnable = computed(() => props.estimate.books.filter(book => !book.error))
const paid = computed(() => hasPaid(props.estimate))
const paidUsd = computed(() => paidTotal(props.estimate))
const missingCharacters = computed(() => props.estimate.totals.missing_characters)

const provider = (book: AudioBatchEstimateBook) => providerName(book.provider?.provider)
const left = (book: AudioBatchEstimateBook) => {
  const dropped = catalog.value
    ? (book.translations?.dropped || []).map(code => code.toUpperCase())
    : (book.offices?.dropped || []).map(office => OFFICE_META[office]?.label || office)
  return dropped.length ? `fica de fora: ${dropped.join(', ')}` : ''
}
const scope = (book: AudioBatchEstimateBook) => {
  if (!catalog.value) return ''
  const translations = book.translations
  if (!translations || translations.mode === 'all') return translations?.applied?.length ? `todas as Bíblias: ${translations.applied.map(code => code.toUpperCase()).join(', ')}` : 'todas as Bíblias do livro'
  if (!translations.applied.length) return 'só os textos do livro'
  return translations.applied.map(code => code.toUpperCase()).join(', ')
}

// Per book, like the one-book receipt; empty means no limit.
const budgetText = ref('')
const budget = computed(() => {
  const digits = budgetText.value.replace(/\D/g, '')
  return digits ? Number(digits) : null
})
const formatBudget = () => { if (budget.value) budgetText.value = number(budget.value) }

const sharing = computed(() => runningNowText(props.runningNow || 0))
const submitLabel = computed(() => {
  const books = plural(runnable.value.length, 'livro', 'livros')
  if (catalog.value) return `Gerar ${books}`
  if (!missingCharacters.value) return 'Nada a gerar'
  return paid.value ? `Gerar ${books} · ${usd(paidUsd.value)}` : `Gerar ${books} · grátis`
})
const canSubmit = computed(() => runnable.value.length > 0 && (catalog.value || missingCharacters.value > 0))
</script>

<template>
  <section class="op-row" style="align-items: flex-start">
    <section class="op-card op-panel op-grow-2">
      <div class="op-panel__head">
        <div class="op-panel__heading">
          <p class="op-eyebrow">{{ plural(runnable.length, 'livro', 'livros') }}, um depois do outro</p>
          <h2>{{ title }}</h2>
          <p>{{ description }}</p>
        </div>
        <button type="button" class="op-link" @click="emit('scope')">Alterar escopo</button>
      </div>

      <ul class="batch-providers" aria-label="Por provedor">
        <li v-for="row in estimate.totals.by_provider" :key="row.provider || 'none'" class="batch-providers__item">
          <span class="batch-providers__name">
            <strong>{{ row.provider_name || providerName(row.provider) }}</strong>
            <span class="op-pill" :class="billingTone(row.billing)">{{ BILLING_LABELS[row.billing || 'unpriced'] }}</span>
          </span>
          <span class="batch-providers__books">{{ plural(row.books, 'livro', 'livros') }}<template v-if="row.usd_per_1k_characters"> · {{ pricePerThousand(row.usd_per_1k_characters) }}</template></span>
          <span v-if="!catalog" class="batch-providers__sum">
            <span>{{ compact(row.characters) }} caracteres</span>
            <strong>{{ row.billing === 'free' ? 'grátis' : usd(row.usd) }}</strong>
          </span>
          <span v-else class="batch-providers__sum"><span>{{ row.billing === 'free' ? 'grátis' : 'custo na simulação' }}</span></span>
        </li>
      </ul>

      <div class="op-only-wide op-table-wrap">
        <table class="op-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Livro</th>
              <th scope="col">Voz</th>
              <th v-if="catalog" scope="col">Bíblias</th>
              <th v-if="!catalog" scope="col" class="is-num">Trechos a narrar</th>
              <th v-if="!catalog" scope="col" class="is-num">Caracteres</th>
              <th scope="col" class="is-num">Custo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(book, index) in estimate.books" :key="book.prayer_book_code" :class="{ 'batch-row--refused': book.error }">
              <td class="op-faint">{{ index + 1 }}</td>
              <th scope="row">
                <span class="batch-book">{{ store.bookName(book.prayer_book_code) }} <OrdoLocBadge :code="book.prayer_book_code" /></span>
                <small v-if="book.error" class="batch-book__error">{{ book.error }}</small>
                <small v-else-if="left(book)" class="batch-book__note">{{ left(book) }}</small>
              </th>
              <td><span class="batch-voice">{{ provider(book) }} <span class="op-pill" :class="billingTone(book.billing)">{{ BILLING_LABELS[book.billing] }}</span></span></td>
              <td v-if="catalog">{{ scope(book) }}</td>
              <td v-if="!catalog" class="is-num">{{ book.estimated ? number(book.missing_clips) : '—' }}</td>
              <td v-if="!catalog" class="is-num">{{ book.estimated ? number(book.missing_characters) : '—' }}</td>
              <td class="is-num"><strong>{{ bookCostText(book) }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <ol class="batch-list op-only-narrow">
        <li v-for="book in estimate.books" :key="book.prayer_book_code" class="batch-list__item" :class="{ 'batch-row--refused': book.error }">
          <div class="op-between">
            <span class="batch-book">{{ store.bookName(book.prayer_book_code) }} <OrdoLocBadge :code="book.prayer_book_code" /></span>
            <strong>{{ bookCostText(book) }}</strong>
          </div>
          <span class="batch-voice">{{ provider(book) }} <span class="op-pill" :class="billingTone(book.billing)">{{ BILLING_LABELS[book.billing] }}</span></span>
          <small v-if="catalog">{{ scope(book) }}</small>
          <small v-else-if="book.estimated">{{ number(book.missing_clips) }} trechos · {{ number(book.missing_characters) }} caracteres</small>
          <small v-if="book.error" class="batch-book__error">{{ book.error }}</small>
          <small v-else-if="left(book)" class="batch-book__note">{{ left(book) }}</small>
        </li>
      </ol>

      <dl v-if="!catalog" class="op-receipt">
        <div><dt>Caracteres a narrar</dt><dd>{{ number(missingCharacters) }}</dd></div>
        <div><dt>Livros pagos</dt><dd>{{ estimate.books.filter(book => !book.error && book.billing === 'paid').length }}</dd></div>
        <div class="is-total"><dt>Custo estimado</dt><dd>{{ paid ? usd(paidUsd) : 'grátis' }}</dd></div>
      </dl>
      <p v-else class="op-note">O livro inteiro percorre Bíblias completas e só a simulação conta o que falta. Simule primeiro: ela não compra nada e mostra, livro por livro, quanto a geração custaria.</p>

      <div class="op-band" style="display: flex; flex-direction: column; gap: 12px; background: var(--op-paper-deep)">
        <label class="op-label" for="audio-batch-budget">Parar cada livro se passar de</label>
        <div class="op-flex">
          <input id="audio-batch-budget" v-model="budgetText" class="op-field" style="width: 200px" inputmode="numeric" placeholder="sem limite" @blur="formatBudget">
          <span class="op-faint" style="font-size: 13px">caracteres por livro. Um livro que passa para e o próximo começa.</span>
        </div>
      </div>

      <p v-if="sharing" class="op-inline-note op-inline-note--warn" role="status"><OrdoIcon name="clock" :size="18" />{{ sharing }}</p>
      <p v-if="refused?.length" class="op-inline-note" role="status">
        <OrdoIcon name="info" :size="18" />
        <span>{{ refused.map(book => `${store.bookName(book.prayer_book_code)}: ${book.error || 'recusado'}`).join(' · ') }}</span>
      </p>
      <p v-if="error" class="op-inline-error" role="alert"><OrdoIcon name="alert" :size="18" />{{ error }}</p>

      <div class="op-between">
        <span class="op-note" style="flex: 1 1 320px">Pode fechar esta página: os livros rodam no servidor, um depois do outro, e aparecem em Execuções. Cancelar o lote para o livro da vez e os que esperam.</span>
        <div class="op-flex">
          <button type="button" class="op-btn" @click="emit('back')">Voltar</button>
          <button v-if="catalog" type="button" class="op-btn" :disabled="busy || !runnable.length" @click="emit('submit', { budget, dryRun: true })">Simular {{ plural(runnable.length, 'livro', 'livros') }}</button>
          <button type="button" class="op-btn op-btn--primary" :disabled="busy || !canSubmit" @click="emit('submit', { budget, dryRun: false })">
            {{ busy ? 'Enviando…' : submitLabel }} <OrdoIcon v-if="!busy && canSubmit" name="arrow" :size="16" />
          </button>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.batch-providers { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
.batch-providers__item { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border: 1px solid var(--op-hair); border-radius: 12px; background: var(--op-paper); }
.batch-providers__name { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.batch-providers__name strong { font-size: 15px; }
.batch-providers__books { color: var(--op-ink-faint); font-size: 12.5px; }
.batch-providers__sum { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; color: var(--op-ink-soft); font-size: 13px; }
.batch-providers__sum strong { color: var(--op-ink); font-family: var(--op-font-display); font-size: 20px; }
.batch-book { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; font-weight: 600; }
.batch-book__note, .batch-book__error { display: block; margin-top: 2px; color: var(--op-ink-faint); font-size: 12px; font-weight: 500; }
.batch-book__error { color: var(--op-danger); }
.batch-voice { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; white-space: nowrap; }
.batch-row--refused { opacity: .7; }
.batch-list { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.batch-list__item { display: flex; flex-direction: column; gap: 6px; padding: 12px 0; border-top: 1px solid var(--op-hair-soft); }
.batch-list__item small { color: var(--op-ink-faint); font-size: 12.5px; }
</style>
