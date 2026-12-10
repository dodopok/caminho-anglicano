<script setup lang="ts">
import OrdoIcon from './Icon.vue'
import OrdoLocBadge from './LocBadge.vue'
import { useOrdoDashboardPresentation } from '../../composables/useOrdoDashboardPresentation'
import { booksInLanguage, mostUsed } from '../../utils/audioBatch'
import { providerName } from '../../utils/audio'
import type { AudioPrayerBook } from '../../types/dashboard'

// The books a generation narrates: one or several. Grouped by language, with
// the voice that narrates each language, and shortcuts for the usual orders
// ("every English book", "the two most used in Portuguese"). More than one
// book runs one after the other, never side by side.
const props = withDefaults(defineProps<{
  modelValue: string[]
  books: AudioPrayerBook[]
  /** Book codes, most used first (Uso → livros). */
  ranking?: string[]
  rankingLoading?: boolean
  /** The provider narrating each language now, by language code ("en", "pt-BR"). */
  providers?: Record<string, string>
  disabled?: boolean
}>(), { ranking: () => [], rankingLoading: false, providers: () => ({}) })

const emit = defineEmits<{ 'update:modelValue': [codes: string[]] }>()

const { languageLabel } = useOrdoDashboardPresentation()

const base = (language?: string | null) => (language || '').toLowerCase().split('-')[0] || ''
const groups = computed(() => {
  const byLanguage = new Map<string, AudioPrayerBook[]>()
  props.books.forEach(book => {
    const key = base(book.language)
    byLanguage.set(key, [...(byLanguage.get(key) || []), book])
  })
  return [...byLanguage.entries()].map(([language, items]) => ({
    language,
    title: language ? languageLabel(language) : 'Outros',
    provider: providerFor(language),
    items
  }))
})

function providerFor (language: string) {
  const entry = Object.entries(props.providers).find(([key]) => base(key) === language)
  return entry ? providerName(entry[1]) : ''
}

const rank = (code: string) => {
  const index = props.ranking.indexOf(code)
  return index < 0 ? null : index + 1
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every(code => b.includes(code))

const shortcuts = computed(() => [
  { key: 'en', label: 'Todos em inglês', codes: booksInLanguage(props.books, 'en') },
  { key: 'pt', label: 'Todos em português', codes: booksInLanguage(props.books, 'pt') },
  { key: 'pt-2', label: 'Os 2 mais usados em português', codes: mostUsed(props.books, props.ranking, 'pt', 2), ranked: true },
  { key: 'pt-3', label: 'Os 3 mais usados em português', codes: mostUsed(props.books, props.ranking, 'pt', 3), ranked: true }
].filter(item => item.codes.length > 0 && !(item.key === 'pt-3' && booksInLanguage(props.books, 'pt').length < 3)))

const choose = (codes: string[]) => emit('update:modelValue', [...codes])
const toggle = (code: string) => emit('update:modelValue', props.modelValue.includes(code)
  ? props.modelValue.filter(item => item !== code)
  : [...props.modelValue, code])
// In the catalogue's order, which is the order the books run in.
const ordered = (codes: string[]) => props.books.map(book => book.code).filter(code => codes.includes(code))
watch(() => props.modelValue, codes => {
  const sorted = ordered(codes)
  if (sorted.length === codes.length && sorted.some((code, index) => code !== codes[index])) emit('update:modelValue', sorted)
})

const detail = (book: AudioPrayerBook) => [book.jurisdiction, book.year].filter(Boolean).join(' · ')
</script>

<template>
  <fieldset class="books-picker" :disabled="disabled">
    <legend class="books-picker__legend">
      <span>Livros</span>
      <span class="books-picker__tools">
        <span class="books-picker__count">{{ modelValue.length ? `${modelValue.length} de ${books.length}` : 'Nenhum escolhido' }}</span>
        <button v-if="modelValue.length" type="button" class="op-link" @click="choose([])">Limpar</button>
      </span>
    </legend>

    <div class="books-picker__shortcuts" role="group" aria-label="Atalhos">
      <button
        v-for="item in shortcuts"
        :key="item.key"
        type="button"
        class="op-chip"
        :class="{ 'is-on': same(modelValue, item.codes) }"
        :aria-pressed="same(modelValue, item.codes)"
        :title="item.codes.join(', ')"
        @click="choose(item.codes)"
      >
        {{ item.label }}
      </button>
    </div>
    <p v-if="rankingLoading" class="books-picker__hint">Lendo o uso dos livros…</p>
    <p v-else-if="!ranking.length" class="books-picker__hint">Sem o ranking de uso, “mais usados” segue a ordem do catálogo.</p>

    <section v-for="group in groups" :key="group.language" class="books-picker__group" :aria-label="group.title">
      <p class="books-picker__group-title">{{ group.title }}<span v-if="group.provider"> · narrado pela {{ group.provider }}</span></p>
      <div class="books-picker__grid">
        <button
          v-for="book in group.items"
          :key="book.code"
          type="button"
          role="checkbox"
          class="books-picker__card"
          :aria-checked="modelValue.includes(book.code)"
          @click="toggle(book.code)"
        >
          <span class="books-picker__box" aria-hidden="true"><OrdoIcon v-if="modelValue.includes(book.code)" name="check" :size="13" :stroke-width="3" /></span>
          <span class="books-picker__copy">
            <strong>{{ book.name }}</strong>
            <small v-if="detail(book) || rank(book.code)">{{ [detail(book), rank(book.code) ? `${rank(book.code)}º em uso` : ''].filter(Boolean).join(' · ') }}</small>
          </span>
          <OrdoLocBadge :code="book.code" />
        </button>
      </div>
    </section>

    <p v-if="modelValue.length > 1" class="books-picker__note">Os {{ modelValue.length }} livros rodam um depois do outro, na ordem acima: o próximo começa quando o anterior termina.</p>
  </fieldset>
</template>

<style scoped>
.books-picker { display: flex; flex-direction: column; gap: 12px; min-width: 0; margin: 0; padding: 0; border: 0; }
.books-picker__legend { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 12px; width: 100%; margin-bottom: 2px; padding: 0; color: var(--op-ink-soft); font-size: 12px; font-weight: 700; }
.books-picker__tools { display: inline-flex; align-items: baseline; gap: 12px; font-weight: 600; }
.books-picker__tools .op-link { font-size: 12.5px; }
.books-picker__count { color: var(--op-ink-faint); font-variant-numeric: tabular-nums; }
.books-picker__shortcuts { display: flex; flex-wrap: wrap; gap: 8px; }
.books-picker__hint { margin: -4px 0 0; color: var(--op-ink-faint); font-size: 12px; }
.books-picker__group { display: flex; flex-direction: column; gap: 8px; }
.books-picker__group-title { margin: 0; color: var(--op-ink); font-size: 12.5px; font-weight: 700; }
.books-picker__group-title span { color: var(--op-ink-faint); font-weight: 500; }
.books-picker__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
.books-picker__card { display: flex; align-items: flex-start; gap: 10px; min-width: 0; padding: 10px 12px; border: 1px solid var(--op-hair); border-radius: 12px; background: var(--op-paper); color: var(--op-ink); cursor: pointer; text-align: left; transition: border-color .15s, background .15s, box-shadow .15s; }
.books-picker__card:hover { border-color: rgba(23, 84, 207, .4); }
.books-picker__card:focus-visible { outline: 2px solid var(--op-action); outline-offset: 2px; }
.books-picker__card[aria-checked="true"] { border-color: var(--op-action); background: var(--op-wash); box-shadow: inset 0 0 0 1px var(--op-action); }
.books-picker__box { display: grid; flex: 0 0 auto; width: 18px; height: 18px; margin-top: 1px; place-items: center; border: 1.5px solid rgba(13, 39, 68, .28); border-radius: 5px; background: var(--op-card); color: #fff; }
.books-picker__card[aria-checked="true"] .books-picker__box { border-color: var(--op-action); background: var(--op-action); }
.books-picker__copy { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
.books-picker__copy strong { font-size: 13.5px; font-weight: 700; line-height: 1.3; }
.books-picker__copy small { color: var(--op-ink-faint); font-size: 12px; line-height: 1.35; }
.books-picker__note { margin: 0; color: var(--op-ink-soft); font-size: 12.5px; line-height: 1.45; }
@media (max-width: 560px) {
  .books-picker__grid { grid-template-columns: 1fr; }
}
</style>
