<script setup lang="ts">
/**
 * Rosa dos ventos com o braço sul mais longo, que forma uma cruz, e a cruz de São
 * Jorge no centro. `light` vai sobre fundo claro, `dark` sobre café e `mono` em uma cor.
 */
const props = withDefaults(defineProps<{ tone?: 'light' | 'dark' | 'mono' }>(), { tone: 'dark' })

const palettes = {
  light: { arms: ['var(--ink)', 'var(--lgb)'], points: ['#935218', '#6d3a0f'], ring: 'var(--ink)', centre: '#fff', cross: '#935218', edge: 'var(--ink)' },
  dark: { arms: ['#fff', '#c9b5a2'], points: ['#d9964f', '#a8672a'], ring: '#ffffff80', centre: '#fff', cross: '#935218', edge: '#2f1d13' },
  mono: {
    arms: ['currentColor', 'currentColor'],
    points: ['currentColor', 'currentColor'],
    ring: '',
    centre: 'var(--fundo,#fff)',
    cross: 'currentColor',
    edge: 'var(--fundo,#fff)',
  },
}
const colors = computed(() => palettes[props.tone])
const arms = [
  ...[45, 135, 225, 315].map((angle) => ({ angle, length: 74, width: 14, waist: 21, main: false })),
  ...[0, 90, 270].map((angle) => ({ angle, length: 102, width: 19, waist: 23, main: true })),
  { angle: 180, length: 144, width: 19, waist: 23, main: true },
]
</script>

<template>
  <svg class="logo" viewBox="-104 -104 208 250" aria-hidden="true">
    <circle v-if="colors.ring" r="62" fill="none" :stroke="colors.ring" stroke-width="6" />
    <g v-for="arm in arms" :key="arm.angle" :transform="`rotate(${arm.angle})`">
      <path :d="`M0 0L${-arm.width} ${-arm.waist}L0 ${-arm.length}Z`" :fill="(arm.main ? colors.arms : colors.points)[0]" />
      <path :d="`M0 0L${arm.width} ${-arm.waist}L0 ${-arm.length}Z`" :fill="(arm.main ? colors.arms : colors.points)[1]" />
    </g>
    <circle r="21" :fill="colors.centre" :stroke="colors.edge" stroke-width="3" />
    <path d="M-4-21h8v17h17v8h-17v17h-8v-17h-17v-8h17z" :fill="colors.cross" />
  </svg>
</template>
