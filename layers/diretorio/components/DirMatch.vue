<script setup lang="ts">
import type { Evaluation } from '../lib/quiz'

/** Bússola pequena de afinidade: acesa inteira quando combina, metade quando é em parte. */
const props = defineProps<{ marks: Evaluation['marks'] }>()

/** Ordem das pontas no mostrador do quiz. */
const SPOKES = ['place', 'moment', 'worship', 'emphasis', 'tradition', 'ordination', 'marriage', 'when']
const ORDER = [1, 3, 5, 7, 0, 2, 4, 6]
const points = computed(() =>
  ORDER.map((index) => {
    const mark = props.marks[SPOKES[index] as keyof Evaluation['marks']]
    return { index, mark, width: index % 2 ? 9 : 12, length: index % 2 ? 38 : 52 }
  }),
)
</script>

<template>
  <svg class="mini" viewBox="-60 -60 120 120" aria-hidden="true">
    <circle r="57" />
    <g v-for="{ index, mark, width, length } in points" :key="index" :transform="`rotate(${index * 45})`">
      <path :class="{ c1: mark === 1 || mark === 2 }" :d="`M0 0L${-width}-15 0 ${-length}Z`" />
      <path :class="{ c2: mark === 2 }" :d="`M0 0L${width}-15 0 ${-length}Z`" />
    </g>
  </svg>
</template>
