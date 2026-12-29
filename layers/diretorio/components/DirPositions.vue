<script setup lang="ts">
import { traditionText } from '../lib/report'
import type { Organization } from '../lib/types'

/** Resumo das posições de uma jurisdição, em três linhas. */
const props = defineProps<{ organization: Organization }>()
const { t } = useDirectory()

const lines = computed(() => {
  const { answers } = props.organization
  const tradition = traditionText(answers, t)
  return [
    {
      label: t.filters.tradition,
      value: tradition || t.ordination.unknown,
      note: tradition && !answers.tradition?.sources?.length ? t.common.ourReading.toLowerCase() : '',
      sources: answers.tradition?.sources,
    },
    { label: t.topics.columns[2], value: t.ordination[answers.ordination?.value ?? 'unknown'], sources: answers.ordination?.sources },
    { label: t.topics.columns[3], value: t.marriageLong[answers.marriage?.value ?? 'unknown'], sources: answers.marriage?.sources },
  ]
})
</script>

<template>
  <ul class="pts">
    <li v-for="line in lines" :key="line.label">
      <span>
        <span class="mut">{{ line.label }}:</span> {{ line.value }}<span v-if="line.note" class="mut">{{ ` (${line.note})` }}</span
        ><DirSource :sources="line.sources" />
      </span>
    </li>
  </ul>
</template>
