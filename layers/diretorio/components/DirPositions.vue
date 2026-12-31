<script setup lang="ts">
import type { Answers, Organization } from '../lib/types'

/**
 * As posições de uma jurisdição, uma por linha, cada uma com a fonte do lado. Na página de uma
 * igreja, `answers` traz as que valem para ela, e cada linha diz se é da diocese ou da jurisdição.
 */
const props = defineProps<{ organization: Organization; answers?: Answers }>()
const { t } = useDirectory()

const answers = computed(() => props.answers ?? props.organization.answers)
const traditions = computed(() => answers.value.tradition?.value?.flat() ?? [])
const levelOf = (topic: 'tradition' | 'ordination' | 'marriage') =>
  props.answers && answers.value[topic]?.value ? t.result.levels[answers.value[topic].level ?? 'organization'] : ''
const lines = computed(() => [
  {
    label: t.topics.columns[2],
    value: t.ordination[answers.value.ordination?.value ?? 'unknown'],
    known: Boolean(answers.value.ordination?.value),
    sources: answers.value.ordination?.sources,
    level: levelOf('ordination'),
  },
  {
    label: t.topics.columns[3],
    value: t.marriageLong[answers.value.marriage?.value ?? 'unknown'],
    known: Boolean(answers.value.marriage?.value),
    sources: answers.value.marriage?.sources,
    level: levelOf('marriage'),
  },
])
</script>

<template>
  <dl class="fat">
    <slot />
    <div v-if="traditions.length || !props.answers">
      <dt>
        {{ t.filters.tradition }}<small v-if="levelOf('tradition')">{{ ` · ${levelOf('tradition')}` }}</small>
      </dt>
      <dd v-if="traditions.length" class="tgs">
        <i v-for="value in traditions" :key="value">{{ t.traditions[value] }}</i>
      </dd>
      <dd v-else>{{ t.ordination.unknown }}</dd>
      <dd v-if="answers.tradition?.sources?.length" class="ft"><DirSource :sources="answers.tradition.sources" /></dd>
      <dd v-else-if="traditions.length" class="ft">{{ t.common.ourReading }}</dd>
    </div>
    <div v-for="line in lines" :key="line.label">
      <dt>
        {{ line.label }}<small v-if="line.level">{{ ` · ${line.level}` }}</small>
      </dt>
      <dd>{{ line.value }}</dd>
      <dd v-if="line.sources?.length" class="ft"><DirSource :sources="line.sources" /></dd>
      <dd v-else-if="line.known" class="ft">{{ t.common.ourReading }}</dd>
    </div>
  </dl>
</template>
