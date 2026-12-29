<script setup lang="ts">
import type { ReportTarget } from '../lib/report'
import { bookFor, bookName, officeAt, officeUrl } from '../lib/ordo'
import { nowIn } from '../lib/schedule'

/** Convite para orar agora no Ordo, no livro da igreja. */
const props = defineProps<{ organization?: string; books?: string[]; medium: string; title?: string; short?: boolean; target?: ReportTarget }>()
const { t, lang, directory, now, mounted } = useDirectory()

const found = computed(() => bookFor(directory.value, props.organization, props.books))
/** No servidor vale a hora do país; no aparelho, a da pessoa. */
const hour = computed(() => (mounted.value ? new Date(now.value).getHours() : nowIn(directory.value.country.timezone, new Date(now.value)).hour))
const office = computed(() => (found.value ? officeAt(hour.value, found.value.book) : 'morning'))

const verse = computed(() => {
  const book = found.value?.book
  if (!book || props.short) return null
  const lines = book[office.value] ?? (office.value === 'evening' && book.language !== 'en' ? book.morning : undefined)
  return Array.isArray(lines) ? { first: lines[0], second: lines[1], unison: book.unison || office.value === 'compline' } : null
})
const caption = computed(() => {
  if (!found.value) return ''
  const { book, fit } = found.value
  const name = [bookName(book, lang), t.ordo.languages[book.language] ?? ''].filter(Boolean).join(', ')
  const hourName = t.ordo.hours[office.value]
  return fit === 0 || props.title ? `${hourName} · ${name}` : `${hourName}. ${fit === 1 ? t.ordo.fallback[1](name) : t.ordo.fallback[2](name)}`
})
</script>

<template>
  <section v-if="found" class="ordo" :class="{ cu: short }">
    <div class="oq1">
      <h3>{{ title || t.ordo.titles[found.fit ? 1 : 0] }}</h3>
      <blockquote v-if="verse" :lang="found.book.language">
        <p>{{ verse.first }}</p>
        <p v-if="verse.unison">{{ verse.second }}</p>
        <p v-else>
          <b>{{ verse.second }}</b>
        </p>
      </blockquote>
      <p class="mut peq">{{ caption }}</p>
    </div>
    <div class="oq2">
      <a class="bt p2" :href="officeUrl(found.book, office, lang, medium, directory.country.code)" target="_blank" rel="noopener">
        <img src="/diretorio/ordo.png" alt="" width="26" height="26" />{{ t.ordo.pray(t.ordo.hours[office]) }}
      </a>
      <p class="mut peq">{{ t.ordo.hint }}</p>
      <DirReportButton v-if="target" :target="target" :label="t.ordo.otherBook" />
    </div>
  </section>
</template>
