<script setup lang="ts">
import { project } from '../lib/geo'
import type { Item } from '../lib/directory'
import { prefersStill } from '../lib/motion'
import type { Result } from '../lib/search'

/**
 * Mapa desenhado com os contornos dos estados: arrasta, aproxima com dois dedos e
 * junta as igrejas próximas num número. Não depende de serviço de mapas.
 */
const props = withDefaults(
  defineProps<{ results: Result[]; region?: string | null; active?: string | null; focus?: Array<[number, number]>; minimum?: number }>(),
  {
    region: null,
    active: null,
    focus: () => [],
    minimum: 5,
  },
)
const emit = defineEmits<{ open: [items: Item[]] }>()
const { t, lang, directory } = useDirectory()
const map = useCountryMap()

type Pinned = { item: Item; at: [number, number] }
interface Cluster {
  key: string
  at: [number, number]
  items: Item[]
}

const root = useTemplateRef<HTMLElement>('root')
const svg = useTemplateRef<SVGSVGElement>('svg')
const view = { x: 0, y: 0, width: 900 }
const clusters = shallowRef<Cluster[]>([])
/** Unidades do desenho por pixel: os pinos e as letras ficam do mesmo tamanho em qualquer zoom. */
const unit = ref(1)
const settled = ref(true)
const arriving = ref(false)
let frame = 0

const width = () => root.value?.clientWidth || 400
const height = () => root.value?.clientHeight || 400
const box = computed<[number, number, number, number]>(() => map.value?.box ?? [0, 0, 600, 600])
const limit = (value: number) => Math.max(0.6, Math.min(Math.max(900, (box.value[2] - box.value[0]) * 2), value))
const wholeCountry = () => {
  const [left, top, right, bottom] = box.value
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: Math.max((right - left) * 1.06, ((bottom - top) * 1.06 * width()) / height()) }
}

function paint() {
  const tall = (view.width * height()) / width()
  svg.value?.setAttribute('viewBox', `${view.x - view.width / 2} ${view.y - tall / 2} ${view.width} ${tall}`)
}

function cluster() {
  const scale = view.width / width()
  const reach = 42 * scale
  const halfWidth = view.width / 2 + reach
  const halfHeight = (height() * scale) / 2 + reach
  const groups: Array<{ at: [number, number]; items: Item[] }> = []
  for (const { item, at } of pinned.value) {
    if (Math.abs(at[0] - view.x) > halfWidth || Math.abs(at[1] - view.y) > halfHeight) continue
    const group = groups.find((entry) => Math.hypot(entry.at[0] - at[0], entry.at[1] - at[1]) < reach * 0.72)
    if (group) group.items.push(item)
    else groups.push({ at, items: [item] })
  }
  clusters.value = groups.map((group) => ({ ...group, key: `${group.items[0]!.key}-${group.items.length}` }))
  unit.value = scale
  settled.value = true
}

function move(target: { x: number; y: number; width: number }) {
  cancelAnimationFrame(frame)
  if (prefersStill() || !root.value?.clientWidth) {
    Object.assign(view, target)
    paint()
    cluster()
    return
  }
  const from = { ...view }
  const start = performance.now()
  settled.value = false
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / 650)
    const eased = 1 - (1 - progress) ** 3
    const zoom = Math.exp(Math.log(from.width) + (Math.log(target.width) - Math.log(from.width)) * eased)
    const along = Math.abs(from.width - target.width) < 0.01 ? eased : (from.width - zoom) / (from.width - target.width)
    Object.assign(view, { x: from.x + (target.x - from.x) * along, y: from.y + (target.y - from.y) * along, width: zoom })
    if (progress === 1) Object.assign(view, target)
    paint()
    if (progress < 1) frame = requestAnimationFrame(step)
    else {
      arriving.value = true
      cluster()
      setTimeout(() => (arriving.value = false), 500)
    }
  }
  frame = requestAnimationFrame(step)
}

const zoom = (factor: number) => move({ ...view, width: limit(view.width * factor) })
function frameAround(points: Array<[number, number]>, minimum: number) {
  if (!points.length) return move(wholeCountry())
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  move({ x: (left + right) / 2, y: (top + bottom) / 2, width: limit(Math.max(minimum, (right - left) * 1.3, ((bottom - top) * 1.35 * width()) / height())) })
}

const pinned = computed<Pinned[]>(() => props.results.filter(({ item }) => !item.anywhere).map(({ item }) => ({ item, at: project(item) })))

const refit = () => frameAround(props.focus, props.minimum)
let observer: ResizeObserver | undefined
watch(
  map,
  async (loaded) => {
    if (!loaded) return
    Object.assign(view, wholeCountry())
    await nextTick()
    paint()
    cluster()
    refit()
    observer = new ResizeObserver(() => {
      paint()
      cluster()
    })
    if (root.value) observer.observe(root.value)
  },
  { flush: 'post' },
)
watch(
  () => [props.results, props.focus],
  () => {
    if (!map.value) return
    cluster()
    refit()
  },
)
defineExpose({ refit })
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
})

/* ---------- gestos ---------- */

const fingers = new Map<number, [number, number]>()
let travelled = 0
let pinch = 0
let dragged = false

function onPointerDown(event: PointerEvent) {
  fingers.set(event.pointerId, [event.clientX, event.clientY])
  travelled = 0
  pinch = 0
}
function onPointerMove(event: PointerEvent) {
  const last = fingers.get(event.pointerId)
  if (!last) return
  const dx = event.clientX - last[0]
  const dy = event.clientY - last[1]
  if (fingers.size === 1) {
    travelled += Math.abs(dx) + Math.abs(dy)
    if (travelled > 6) {
      svg.value?.setPointerCapture(event.pointerId)
      const scale = view.width / width()
      view.x -= dx * scale
      view.y -= dy * scale
      paint()
    }
  }
  fingers.set(event.pointerId, [event.clientX, event.clientY])
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()] as [[number, number], [number, number]]
    const apart = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (pinch) {
      view.width = limit((view.width * pinch) / apart)
      paint()
    }
    pinch = apart
    travelled = 99
  }
}
function onPointerUp(event: PointerEvent) {
  fingers.delete(event.pointerId)
  pinch = 0
  if (travelled > 6) cluster()
  dragged = travelled > 6
}
let wheelTimer: ReturnType<typeof setTimeout> | undefined
function onWheel(event: WheelEvent) {
  // Rolar a página continua rolando a página; Ctrl ou o gesto de pinça aproximam.
  if (!event.ctrlKey) return
  event.preventDefault()
  view.width = limit(view.width * (1 + event.deltaY * 0.01))
  paint()
  clearTimeout(wheelTimer)
  wheelTimer = setTimeout(cluster, 120)
}
function open(group: Cluster) {
  if (dragged) {
    dragged = false
    return
  }
  if (group.items.length === 1 || view.width < 1.2) return emit('open', group.items.slice(0, 8))
  frameAround(group.items.map(project), view.width / 6)
}

/* ---------- desenho ---------- */

const countLabel = (count: number) => (directory.value.byDiocese ? t.common.dioceses(count) : t.common.churches(count))
const radius = (count: number) => (13 + Math.min(9, Math.sqrt(count) * 1.6)) * unit.value
const isActive = (group: Cluster) => Boolean(props.active && group.items.some((item) => item.key === props.active))

/** Nomes das cidades, só de perto e sem um por cima do outro. */
const labels = computed(() => {
  const { byDiocese } = directory.value
  const scale = unit.value
  if (scale * width() >= (byDiocese ? 700 : 130)) return []
  const placed: Array<{ text: string; x: number; y: number }> = []
  for (const group of clusters.value.filter((entry) => entry.items[0]!.city && (!byDiocese || entry.items.length === 1)).slice(0, 40)) {
    const text = byDiocese ? group.items[0]!.name : group.items[0]!.city!
    const x = group.at[0]
    const y = group.at[1] + (group.items.length > 1 ? 34 : 16) * scale
    if (!placed.some((other) => other.text === text || (Math.abs(other.x - x) < 90 * scale && Math.abs(other.y - y) < 20 * scale))) placed.push({ text, x, y })
  }
  return placed
})
</script>

<template>
  <div ref="root" class="mapa">
    <svg
      ref="svg"
      class="mp"
      role="group"
      :aria-label="`${t.map.label}: ${directory.country.names[lang]}`"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    >
      <g v-if="map">
        <path v-for="(path, index) in map.background" :key="`b${index}`" class="e b" :d="path" />
        <path v-for="[code, path] in map.shapes" :key="code" class="e" :class="{ f: code && code === region }" :d="path" />
      </g>
      <g class="cs" :style="{ opacity: settled ? 1 : 0 }">
        <text v-for="label in labels" :key="label.text" class="cid" :style="{ strokeWidth: 3 * unit }" :x="label.x" :y="label.y" :font-size="14 * unit">
          {{ label.text }}
        </text>
      </g>
      <g class="ps" :style="{ opacity: settled ? 1 : 0 }">
        <g
          v-for="group in clusters"
          :key="group.key"
          class="pin"
          :class="{ gr: group.items.length > 1, on: isActive(group), nv: arriving }"
          tabindex="0"
          role="button"
          :aria-label="group.items.length > 1 ? countLabel(group.items.length) : group.items[0]!.name"
          :transform="`translate(${group.at[0]} ${group.at[1]})`"
          @click="open(group)"
          @keydown.enter.prevent="open(group)"
          @keydown.space.prevent="open(group)"
        >
          <circle :r="22 * unit" style="fill: transparent; stroke: none" />
          <template v-if="group.items.length > 1">
            <circle :r="radius(group.items.length) * (isActive(group) ? 1.25 : 1)" />
            <text :font-size="14 * unit">{{ group.items.length }}</text>
          </template>
          <g v-else class="pt" :transform="`scale(${unit * (isActive(group) ? 1.35 : 1)})`">
            <path class="po" d="M0 1.5L-10.5-17 0-30.5 10.5-17Z" />
            <path class="pa" d="M0 0L-9-17 0-28Z" />
            <path class="pb" d="M0 0L9-17 0-28Z" />
          </g>
        </g>
      </g>
    </svg>
    <div class="ctl">
      <button type="button" :aria-label="t.map.zoomIn" @click="zoom(0.5)"><DirIcon name="plus" /></button>
      <button type="button" :aria-label="t.map.zoomOut" @click="zoom(2)"><DirIcon name="minus" /></button>
      <button type="button" :aria-label="t.map.home" @click="move(wholeCountry())"><DirIcon name="fit" /></button>
    </div>
    <div class="esq">
      <b>{{ countLabel(results.length) }}</b>
    </div>
    <slot />
  </div>
</template>
