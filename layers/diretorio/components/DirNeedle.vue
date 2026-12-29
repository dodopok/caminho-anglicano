<script setup lang="ts">
import { bearing, distanceLabel, type Point } from '../lib/geo'

/** Distância e para que lado fica. Sem lugar de partida exato, só a distância. */
const props = defineProps<{ from?: (Point & { postalCode?: boolean }) | null; to: Point; distance: number }>()
const { t, lang, directory } = useDirectory()

const angle = computed(() => (props.from && !props.from.postalCode && props.distance >= 0.3 ? bearing(props.from, props.to) : null))
const label = computed(() => distanceLabel(props.distance, lang, directory.value.country.miles))
</script>

<template>
  <span v-if="angle != null" class="rumo">
    <svg viewBox="-12 -12 24 24" aria-hidden="true">
      <circle r="11" />
      <g :style="{ '--a': `${angle.toFixed(0)}deg` }">
        <path d="M0 7L-5 5 0-8Z" />
        <path class="b" d="M0 7L5 5 0-8Z" />
      </g>
    </svg>
    {{ label }} {{ t.common.bearings[Math.round(angle / 45) % 8] }}
  </span>
  <template v-else>{{ label }}</template>
</template>
