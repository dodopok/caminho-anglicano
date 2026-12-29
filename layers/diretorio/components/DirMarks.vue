<script setup lang="ts">
import { CRITERIA, questionsFor, type Evaluation, type Mark, type Need } from '../lib/quiz'
import { traditionText } from '../lib/report'
import type { Answers } from '../lib/types'

/** Ponto por ponto: combina, em parte, difere, ou não achamos posição pública; e de quem é a resposta. */
const props = defineProps<{ marks: Evaluation['marks']; answers: Answers; needs?: Need[] }>()
const { t, directory } = useDirectory()

const questions = computed(() => questionsFor(directory.value, t))
const optionLabel = (id: string, value: string) =>
  questions.value.find((question) => question.id === id)?.options?.find((option) => option.value === value)?.label ?? value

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
            : (props.answers[criterion]?.value?.[0] ?? []).map((value) => optionLabel(criterion, value)).join(', ')
    const level = props.answers[criterion]?.level
    return {
      criterion,
      ...look(mark),
      label: questions.value.find((question) => question.id === criterion)?.label,
      says: mark === null ? '' : says,
      level: mark === null || !level ? '' : t.result.levels[level],
    }
  }),
)
const wanted = computed(() =>
  (props.needs ?? []).map(({ id, has }) => ({
    id,
    ...look(has === null ? null : has ? 2 : 0),
    label: optionLabel('needs', id),
    says: t.result.has[has === null ? 1 : has ? 0 : 2],
  })),
)
const time = computed(() => (props.marks.when === undefined ? null : look(props.marks.when)))
</script>

<template>
  <ul class="pts">
    <li v-for="line in lines" :key="line.criterion" :class="line.css">
      <DirIcon :name="line.icon" />
      <span
        ><strong>{{ line.label }}:</strong> {{ t.result.marks[line.word]!.toLowerCase() }}<template v-if="line.says">. {{ line.says }}</template
        ><small v-if="line.level" class="mut"> · {{ line.level }}</small></span
      >
    </li>
    <li v-for="line in wanted" :key="line.id" :class="line.css">
      <DirIcon :name="line.icon" />
      <span
        ><strong>{{ line.label }}:</strong> {{ line.says?.toLowerCase() }}</span
      >
    </li>
    <li v-if="time" :class="time.css">
      <DirIcon :name="time.icon" />
      <span
        ><strong>{{ questions.find((question) => question.id === 'when')?.label }}:</strong>
        {{ time.word === 3 ? t.church.noTimes.toLowerCase() : t.result.marks[time.word]!.toLowerCase() }}</span
      >
    </li>
  </ul>
</template>
