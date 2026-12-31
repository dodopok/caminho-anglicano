<script setup lang="ts">
import type { ReportPart, ReportState } from '../lib/group'
import { noticeOf } from '../lib/notice'

/** Os avisos que esperam sobre a mesma igreja, um por linha: marcar é aceitar. */
const props = defineProps<{ parts: ReportPart[] }>()
const chosen = defineModel<Set<string>>({ required: true })
defineEmits<{ discard: [id: string] }>()

const STATES: Record<ReportState, string> = { change: '', same: 'A ficha já diz isto', read: 'Precisa de você' }
/** Como a pessoa sabe e o contato aparecem uma vez, embaixo de todos. */
const HOW = ['how', 'how-other', 'link']
const lines = computed(() => props.parts.map((part) => {
  const notice = noticeOf({ text: '', details: part.details })
  const answers = part.details?.answers ?? []
  return {
    part, notice,
    said: [...answers.filter(({ id }) => !HOW.includes(id) && id !== 'comment').map(({ answer }) => answer), notice.message].filter(Boolean).join(', '),
    comment: answers.find(({ id }) => id === 'comment')?.answer ?? '',
    how: answers.filter(({ id }) => HOW.includes(id)).map(({ answer }) => answer).join(', '),
  }
}))
const toggle = (id: string) => {
  const next = new Set(chosen.value)
  if (!next.delete(id)) next.add(id)
  chosen.value = next
}
/** O que falta soma ao que a ficha tem, não troca. */
const adds = ({ details }: ReportPart) => /-missing$/.test(details?.reason?.id ?? '')
const all = computed(() => props.parts.every(({ id }) => chosen.value.has(id)))
const toggleAll = () => (chosen.value = new Set(all.value ? [] : props.parts.map(({ id }) => id)))
</script>

<template>
  <section class="pn-card pn-reports">
    <header><h2>{{ parts.length }} avisos desta igreja</h2><button type="button" class="lk" @click="toggleAll">{{ all ? 'Desmarcar todos' : 'Marcar todos' }}</button></header>
    <TransitionGroup name="pn-row" tag="ul">
      <li v-for="{ part, notice, said, comment, how } in lines" :key="part.id" :class="[`is-${part.state}`, { 'is-off': !chosen.has(part.id) }]">
        <label>
          <input type="checkbox" :checked="chosen.has(part.id)" @change="toggle(part.id)" />
          <span>
            <b>{{ notice.part }}<small v-if="notice.reason">{{ notice.reason }}</small></b>
            <span class="pn-reports-said"><del v-if="notice.current && !adds(part)">{{ notice.current }}</del><PnIcon v-if="notice.current && !adds(part) && said" name="arrow" /><ins v-if="said">{{ said }}</ins></span>
            <em v-if="comment">“{{ comment }}”</em>
            <small class="mut">{{ [ago(part.at), how].filter(Boolean).join(' · ') }}</small>
            <span v-if="STATES[part.state]" class="pn-pill" :class="{ 'is-hot': part.state === 'read' }">{{ STATES[part.state] }}</span>
          </span>
        </label>
        <button type="button" class="pn-round" :aria-label="`Descartar só este: ${notice.part}`" title="Descartar só este" @click="$emit('discard', part.id)"><PnIcon name="cross" /></button>
      </li>
    </TransitionGroup>
    <p class="mut peq">Publicar resolve os marcados de uma vez. Os outros continuam na caixa.</p>
  </section>
</template>
