<script setup lang="ts">
import { CRITERIA, type Evaluation, type Mark } from '../lib/quiz'
import { traditionText } from '../lib/report'
import type { Answers } from '../lib/types'

/** Ponto por ponto: combina, em parte, difere, ou não achamos posição pública. */
const props = defineProps<{ marks: Evaluation['marks']; answers: Answers }>()
const { t } = useDirectory()

const look = (mark: Mark) =>
  mark === 2
    ? ({ css: 's2', icon: 'check', word: 0 } as const)
    : mark === 1
      ? ({ css: 's1', icon: 'partly', word: 1 } as const)
      : mark === 0
        ? ({ css: 's0', icon: 'cross', word: 2 } as const)
        : ({ css: 'sn', icon: 'question', word: 3 } as const)
const lines = computed(() =>
  CRITERIA.filter((criterion) => criterion in props.marks).map((criterion) => {
    const mark = props.marks[criterion] ?? null
    const says =
      criterion === 'ordination'
        ? t.ordination[props.answers.ordination?.value ?? 'unknown']
        : criterion === 'marriage'
          ? t.marriageLong[props.answers.marriage?.value ?? 'unknown']
          : criterion === 'tradition'
            ? traditionText(props.answers, t)
            : ''
    return { criterion, ...look(mark), label: t.quiz.questions.find((question) => question.id === criterion)?.label, says: mark === null ? '' : says }
  }),
)
</script>

<template>
  <ul class="pts">
    <li v-for="line in lines" :key="line.criterion" :class="line.css">
      <DirIcon :name="line.icon" />
      <span
        ><strong>{{ line.label }}:</strong> {{ t.result.marks[line.word]!.toLowerCase() }}<template v-if="line.says">. {{ line.says }}</template></span
      >
    </li>
  </ul>
</template>
