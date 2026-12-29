<script setup lang="ts">
import type { Spoke } from '../lib/quiz'

/** Bússola compacta do quiz, sem os nomes gravados: cartão do início e resultado no celular. */
const props = withDefaults(defineProps<{ spokes: Spoke[]; current?: number; interactive?: boolean; changeWord?: string }>(), { current: -1, changeWord: '' })
const emit = defineEmits<{ select: [index: number] }>()

const ORDER = [1, 3, 5, 7, 0, 2, 4, 6]
const marks = Array.from({ length: 72 }, (_, index) => index)
const fills = { open: ['var(--u1)', 'var(--u2)'], skipped: ['var(--p1)', 'var(--p2)'], answered: ['var(--l1)', 'var(--l2)'] }
const stateOf = (index: number) => props.spokes[index]?.state ?? 'open'
const complete = computed(() => props.spokes.length === 8 && props.spokes.every((spoke) => spoke.state !== 'open'))
const attributes = (index: number) => {
  const spoke = props.spokes[index]
  return props.interactive && spoke ? { role: 'button', tabindex: 0, 'aria-label': `${spoke.label}: ${spoke.answer}. ${props.changeWord}` } : {}
}
</script>

<template>
  <svg class="ros" viewBox="-136 -136 272 272" :role="interactive ? 'group' : undefined" :aria-hidden="interactive ? undefined : true">
    <circle r="131" fill="none" stroke="var(--anel,currentColor)" stroke-width="3" />
    <circle r="110" fill="none" stroke="var(--anel,currentColor)" stroke-width="1" />
    <circle r="62" fill="none" stroke="var(--anel,currentColor)" stroke-width="1.2" stroke-dasharray="2 5" />
    <template v-for="mark in marks" :key="mark">
      <path
        v-if="mark % 9"
        :d="`M0-126V${mark % 3 ? -120 : -115}`"
        :transform="`rotate(${mark * 5})`"
        stroke="var(--anel,currentColor)"
        :stroke-width="mark % 3 ? 1 : 2"
      />
      <circle v-else class="cr" :class="{ on: stateOf(mark / 9) !== 'open' }" cy="-120.5" r="4.6" :transform="`rotate(${mark * 5})`" />
    </template>
    <g
      v-for="index in ORDER"
      :key="`p${index}`"
      :transform="`rotate(${index * 45})`"
      v-bind="attributes(index)"
      @click="interactive && emit('select', index)"
      @keydown.enter="interactive && emit('select', index)"
    >
      <path v-if="interactive" d="M0 0L-34-60 0-126 34-60Z" fill="transparent" />
      <g class="v" :class="{ on: stateOf(index) !== 'open', agora: current === index && stateOf(index) === 'open' }">
        <path :d="`M0 0L${index % 2 ? -16 : -21} -27L0 ${index % 2 ? -78 : -106}Z`" :fill="fills[stateOf(index)][0]" />
        <path :d="`M0 0L${index % 2 ? 16 : 21} -27L0 ${index % 2 ? -78 : -106}Z`" :fill="fills[stateOf(index)][1]" />
      </g>
    </g>
    <g class="miolo">
      <circle r="19" fill="#fff" stroke="var(--anel,currentColor)" stroke-width="3" />
      <path d="M-4-19h8v15h15v8h-15v15h-8v-15h-15v-8h15z" :fill="complete ? '#935218' : '#ad9179'" />
    </g>
  </svg>
</template>
