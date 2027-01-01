<script setup lang="ts">
import type { Item } from '../lib/directory'
import { bcpUse } from '../lib/main-service'
import { languageName } from '../lib/quiz'
import type { ReportTarget } from '../lib/report'
import { NEED_FEATURES } from '../lib/types'

/** Como é esta igreja, no que ela mesma diz: culto, livro, ênfase, tradição e o que tem para quem chega. */
const props = defineProps<{ item: Item }>()
const { t, lang } = useDirectory()

const church = computed(() => props.item.church!)
const answers = computed(() => church.value.answers ?? {})
const optionLabel = (id: string, value: string) =>
  t.quiz.questions.find((question) => question.id === id)?.options?.find((option) => option.value === value)?.label ?? value
const bcp = computed(() => bcpUse(church.value))
const bookSources = computed(() => {
  const { books, services } = church.value.origins ?? {}
  return [books ?? services ?? []].flat()
})
const lines = computed(() =>
  [
    { label: t.topics.worship, value: answers.value.worship?.value?.[0].map((value) => t.worshipSentences[value]).join(' '), answer: answers.value.worship },
    { label: t.ordo.book, value: bcp.value && t.church.bcp[bcp.value], answer: { sources: bookSources.value } },
    {
      label: t.topics.emphasis,
      value: answers.value.emphasis?.value?.[0].map((value) => optionLabel('emphasis', value)).join('. '),
      answer: answers.value.emphasis,
    },
    { label: t.filters.tradition, value: answers.value.tradition?.value?.[0].map((value) => t.traditions[value]).join(', '), answer: answers.value.tradition },
    {
      label: t.topics.ordination,
      value: answers.value.ordination?.value && t.ordinationSentences[answers.value.ordination.value],
      answer: answers.value.ordination,
    },
    { label: t.topics.marriage, value: answers.value.marriage?.value && t.marriageSentences[answers.value.marriage.value], answer: answers.value.marriage },
  ].filter((line) => line.value),
)
/** Só o que a igreja diz que tem; o que ela diz que não tem também ajuda quem vai. */
const features = computed(() => NEED_FEATURES.flatMap((id) => (church.value.features?.[id] === undefined ? [] : [{ id, has: church.value.features[id] }])))
const languages = computed(() => (church.value.languages ?? []).map((code) => languageName(code, lang)))
const known = computed(() => lines.value.length > 0 || features.value.length > 0 || languages.value.length > 1)
const target = computed<ReportTarget>(() => ({ field: 'profile', item: props.item }))
</script>

<template>
  <section>
    <DirSectionTitle :target="target">{{ t.church.profile }}</DirSectionTitle>
    <template v-if="known">
      <ul class="pts">
        <li v-for="line in lines" :key="line.label">
          <span
            ><span class="mut">{{ line.label }}:</span> {{ line.value }}<DirSource :sources="line.answer?.sources"
          /></span>
        </li>
        <li v-if="languages.length > 1">
          <span
            ><span class="mut">{{ t.church.languages }}:</span> {{ languages.join(', ') }}</span
          >
        </li>
        <li v-for="{ id, has } in features" :key="id" :class="has ? 's2' : 's0'">
          <DirIcon :name="has ? 'check' : 'cross'" /><span>{{ t.church.features[id] }}</span>
        </li>
      </ul>
      <p class="mut peq">{{ t.church.profileOwn }}</p>
    </template>
    <template v-else>
      <p class="mut">{{ t.church.profileEmpty }}</p>
      <DirReportAction class="bt p3" :target="target">{{ t.church.profileTell }}</DirReportAction>
    </template>
  </section>
</template>
