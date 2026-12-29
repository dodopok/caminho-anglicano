<script setup lang="ts">
import type { Spoke } from '../lib/quiz'

/** Mostrador do quiz: os oito assuntos gravados no aro, e a ponta respondida acesa. */
const props = withDefaults(defineProps<{ spokes: Spoke[]; current?: number; reverse?: boolean; interactive?: boolean; changeWord?: string }>(), {
  current: -1,
  changeWord: '',
})
const emit = defineEmits<{ select: [index: number] }>()

/** As pontas cardeais por último, para ficarem por cima. */
const ORDER = [1, 3, 5, 7, 0, 2, 4, 6]
const ticks = Array.from({ length: 120 }, (_, index) => index).filter((index) => index % 15)

const fills = { open: ['var(--u1)', 'var(--u2)'], skipped: ['var(--p1)', 'var(--p2)'], answered: ['var(--l1)', 'var(--l2)'] }
const points = computed(() =>
  ORDER.flatMap((index) => {
    const spoke = props.spokes[index]
    if (!spoke) return []
    const length = index % 2 ? 86 : 114
    const width = index % 2 ? 17 : 23
    return [
      { index, spoke, fill: fills[spoke.state], on: spoke.state !== 'open', left: `M0 0L${-width}-29 0 ${-length}Z`, right: `M0 0L${width}-29 0 ${-length}Z` },
    ]
  }),
)
const attributes = (index: number, spoke: Spoke) =>
  props.interactive ? { role: 'button', tabindex: 0, 'aria-label': `${spoke.label}: ${spoke.answer}. ${props.changeWord}` } : {}
</script>

<template>
  <svg class="ros" viewBox="-160 -160 320 320" :role="interactive ? 'group' : undefined" :aria-hidden="interactive ? undefined : true">
    <circle class="aro1" r="158" />
    <circle class="aro2" r="128" />
    <circle class="aro3" r="70" />
    <path v-for="tick in ticks" :key="tick" class="tq" :d="`M0-128V${tick % 5 ? -122 : -117}`" :transform="`rotate(${tick * 3})`" />
    <g
      v-for="point in points"
      :key="point.index"
      :transform="`rotate(${point.index * 45 * (reverse ? -1 : 1)})`"
      v-bind="attributes(point.index, point.spoke)"
      @click="interactive && emit('select', point.index)"
      @keydown.enter="interactive && emit('select', point.index)"
    >
      <path v-if="interactive" d="M-50-158H50L36-60 0 0-36-60Z" fill="transparent" />
      <g class="v" :class="{ on: point.on, agora: current === point.index }">
        <path :d="point.left" :fill="point.fill[0]" />
        <path :d="point.right" :fill="point.fill[1]" />
      </g>
      <g class="dl" :class="{ on: point.on, agora: current === point.index }">
        <text y="-143" dy=".34em">{{ point.spoke.label }}</text>
      </g>
    </g>
    <g class="miolo">
      <circle r="20" fill="#fff" />
      <path d="M-4-20h8v16h16v8h-16v16h-8v-16h-16v-8h16z" fill="#935218" />
    </g>
  </svg>
</template>
