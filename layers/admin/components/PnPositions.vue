<script setup lang="ts">
import type { Answers, Topic } from '../../diretorio/lib/types'
import type { ChurchForm } from '../lib/form'
import { answerText, POSITIONS } from '../lib/labels'

/** As posições, com as mesmas opções do quiz. Sem resposta própria, vale a de cima (`inherited`). */
const answers = defineModel<ChurchForm['answers']>({ required: true })
const props = defineProps<{ inherited?: Answers, from?: string, only?: Topic[] }>()
const topics = computed(() => POSITIONS.filter(({ id }) => !props.only || props.only.includes(id)))
const degreesOf = (id: Topic) => (Array.isArray(answers.value[id]) ? (answers.value[id] as string[][]) : [[], []])
const degreeOf = (id: Topic, value: string) => (Array.isArray(answers.value[id]) ? degreesOf(id).findIndex((list) => list.includes(value)) : answers.value[id] === value ? 0 : -1)
function set(id: Topic, value: string[][] | string | null) {
  const { [id]: _, ...others } = answers.value
  answers.value = value === null ? others : { ...others, [id]: value }
}
/** Um toque marca como principal, outro como "em parte", outro tira. */
function toggle(id: Topic, max: number, value: string) {
  if (max === 1) return set(id, answers.value[id] === value ? null : value)
  const [main, some] = degreesOf(id) as [string[], string[]]
  const degree = degreeOf(id, value)
  const next = [main.filter((other) => other !== value), some.filter((other) => other !== value)]
  if (degree < 0) next[next[0]!.length < max ? 0 : 1]!.push(value)
  else if (degree === 0 && next[0]!.length) next[1]!.push(value)
  set(id, next[0]!.length ? next : null)
}
const inheritedText = (id: Topic) => answerText(id, props.inherited?.[id]?.value)
</script>

<template>
  <div class="pn-positions">
    <fieldset v-for="topic in topics" :key="topic.id">
      <legend>{{ topic.label }}</legend>
      <p v-if="!answers[topic.id]" class="mut peq">{{ inheritedText(topic.id) ? `Segue ${from || 'a jurisdição'}: ${inheritedText(topic.id)}` : 'Sem resposta: o site diz que não encontrou uma posição pública.' }}</p>
      <div class="pn-options" :class="{ 'is-one': topic.max === 1 }">
        <button v-for="option in topic.options" :key="option.value" type="button" class="pn-option" :aria-pressed="degreeOf(topic.id, option.value) >= 0" :data-degree="degreeOf(topic.id, option.value)" @click="toggle(topic.id, topic.max, option.value)">
          <i aria-hidden="true"><PnIcon v-if="degreeOf(topic.id, option.value) >= 0" :name="degreeOf(topic.id, option.value) ? 'partly' : 'check'" /></i>
          <span>{{ option.label }}<small v-if="degreeOf(topic.id, option.value) === 1">em parte</small><small v-else-if="option.hint">{{ option.hint }}</small></span>
        </button>
      </div>
      <button v-if="answers[topic.id]" type="button" class="lk" @click="set(topic.id, null)">Tirar a resposta própria</button>
    </fieldset>
  </div>
</template>
