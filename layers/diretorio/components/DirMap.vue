<script setup lang="ts">
import type { Streets } from '../client/streets'
import { whenIdle } from '../client/idle'
import { MAP_ASPECT, project, streetZoom, unitAtZoom, unproject } from '../lib/geo'
import { cityName, organizationShort, type Item } from '../lib/directory'
import { DETAIL_SIZE, LINE_HEIGHT, pinBox, placeLabels, TITLE_SIZE, wrapName, type LabelRequest } from '../lib/map-labels'
import { prefersStill } from '../lib/motion'
import type { Result } from '../lib/search'

/**
 * Mapa desenhado com os contornos dos estados: arrasta, aproxima com a rolagem ou com
 * dois dedos e junta as igrejas próximas num número. De perto, as ruas e os bairros
 * (client/streets.ts) entram por baixo; se não carregarem, o desenho continua valendo.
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
/** O mais perto que chega: dá para ler o nome das ruas em volta da igreja. */
const closest = () => width() * unitAtZoom(17.5)
const limit = (value: number) => Math.max(closest(), Math.min(Math.max(900, (box.value[2] - box.value[0]) * 2), value))
const wholeCountry = () => {
  const [left, top, right, bottom] = box.value
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: Math.max((right - left) * 1.06, ((bottom - top) * 1.06 * width()) / height() / MAP_ASPECT) }
}

function paint() {
  const tall = ((view.width * height()) / width()) * MAP_ASPECT
  svg.value?.setAttribute('viewBox', `${view.x - view.width / 2} ${view.y - tall / 2} ${view.width} ${tall}`)
  followStreets()
}

/* ---------- ruas ---------- */

/** Zoom em que as ruas aparecem no lugar do desenho, e em que cada igreja ganha nome. */
const STREETS_FROM = 7.5
const NAMES_FROM = 9
const ground = useTemplateRef<HTMLElement>('ground')
const near = ref(false)
const streetsReady = ref(false)
const streetsOn = computed(() => near.value && streetsReady.value)
let streets: Streets | null = null
let streetsAsked = false
let gone = false

function streetView() {
  const { lat, lng } = unproject([view.x, view.y])
  return { center: [lng, lat] as [number, number], zoom: streetZoom(view.width / width()) }
}
function followStreets() {
  if (!root.value?.clientWidth) return
  const target = streetView()
  near.value = target.zoom >= STREETS_FROM
  if (near.value && streets) streets.follow(target)
  // O código das ruas pesa: só vem para quem chega perto, e sem atrasar o resto.
  if (import.meta.client && near.value && !streetsAsked) {
    streetsAsked = true
    whenIdle(() => void openStreets())
  }
}
const nightTime = () => matchMedia('(prefers-color-scheme: dark)')
function repaintStreets() {
  if (!streets) return
  closeStreets()
  void openStreets()
}
async function openStreets() {
  try {
    const { openStreets: open } = await import('../client/streets')
    if (gone || !ground.value) return
    const { matches: dark } = nightTime()
    streets = open(ground.value, lang, dark, streetView(), () => (streetsReady.value = true), closeStreets)
    keepPlaces()
  } catch (error) {
    console.warn('Mapa de ruas:', error)
    // Sem WebGL ou sem rede, fica o desenho dos estados.
    closeStreets()
  }
}
function closeStreets() {
  streetsReady.value = false
  streets?.destroy()
  streets = null
}

function cluster() {
  const scale = view.width / width()
  const reach = 42 * scale
  const halfWidth = view.width / 2 + reach
  const halfHeight = (height() * scale * MAP_ASPECT) / 2 + reach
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
  goal = null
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
  move({
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: limit(Math.max(minimum, (right - left) * 1.3, ((bottom - top) * 1.35 * width()) / height() / MAP_ASPECT)),
  })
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
      if (!root.value?.clientWidth) return
      streets?.resize()
      paint()
      cluster()
    })
    if (root.value) observer.observe(root.value)
    window.addEventListener('wheel', noteGesture, { capture: true, passive: true })
    nightTime().addEventListener('change', repaintStreets)
  },
  { flush: 'post' },
)
watch(
  () => [props.results, props.focus],
  () => map.value && cluster(),
)
// Só outra busca move o mapa: fechar a ficha de uma igreja volta para onde a pessoa estava.
watch(
  () => `${props.minimum} ${props.focus.join(' ')}`,
  () => map.value && refit(),
)
defineExpose({ refit })
onBeforeUnmount(() => {
  gone = true
  closeStreets()
  nightTime().removeEventListener('change', repaintStreets)
  observer?.disconnect()
  window.removeEventListener('wheel', noteGesture, { capture: true })
  cancelAnimationFrame(frame)
})

/* ---------- gestos ---------- */

const fingers = new Map<number, [number, number]>()
let travelled = 0
let pinch = 0
let between: [number, number] = [0, 0]
let dragged = false

function onPointerDown(event: PointerEvent) {
  stopWheel()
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
      view.y -= dy * scale * MAP_ASPECT
      paint()
    }
  }
  fingers.set(event.pointerId, [event.clientX, event.clientY])
  if (fingers.size === 2) {
    const [a, b] = [...fingers.values()] as [[number, number], [number, number]]
    const apart = Math.hypot(a[0] - b[0], a[1] - b[1])
    const middle: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (pinch && root.value) {
      // O lugar que estava entre os dedos continua entre eles.
      const area = root.value.getBoundingClientRect()
      const before = view.width / width()
      const x = view.x + (between[0] - area.left - area.width / 2) * before
      const y = view.y + (between[1] - area.top - area.height / 2) * before * MAP_ASPECT
      view.width = Math.min(widest(), limit((view.width * pinch) / apart))
      const after = view.width / width()
      view.x = x - (middle[0] - area.left - area.width / 2) * after
      view.y = y - (middle[1] - area.top - area.height / 2) * after * MAP_ASPECT
      paint()
      unit.value = after
      if (event.timeStamp - gathered > 90) {
        gathered = event.timeStamp
        cluster()
      }
    }
    pinch = apart
    between = middle
    travelled = 99
  }
}
function onPointerUp(event: PointerEvent) {
  fingers.delete(event.pointerId)
  pinch = 0
  if (travelled > 6) cluster()
  dragged = travelled > 6
}

/* A rolagem aproxima e afasta, em volta do ponto onde está o mouse. */
const GESTURE_PAUSE = 250
let lastWheel = 0
let onMap = false
let goal: { width: number; anchor: [number, number]; at: [number, number] } | null = null
let gathered = 0

/** Até onde a rolagem afasta: o país inteiro, com alguma folga. */
const widest = () => Math.max(wholeCountry().width * 1.2, view.width)

/**
 * De quem é a rolagem se decide quando ela começa. A que vem da página passa por cima do
 * mapa sem parar nele; a que começa no mapa com o país inteiro à vista, e afastaria mais, é da página.
 */
function noteGesture(event: WheelEvent) {
  if (event.timeStamp - lastWheel > GESTURE_PAUSE) {
    const inside = event.target instanceof Node && Boolean(svg.value?.contains(event.target))
    onMap = inside && !(event.deltaY > 0 && view.width >= wholeCountry().width * 1.19)
  }
  lastWheel = event.timeStamp
}
function onWheel(event: WheelEvent) {
  if (!onMap && !event.ctrlKey) return
  event.preventDefault()
  const area = root.value?.getBoundingClientRect()
  if (!area || !event.deltaY) return
  cancelAnimationFrame(frame)
  settled.value = true
  // Linhas ou páginas, em alguns navegadores; a pinça do trackpad chega com Ctrl e passos pequenos.
  const pixels = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 400 : 1)
  const step = Math.max(-240, Math.min(240, pixels)) * (event.ctrlKey ? 0.01 : 0.0022)
  const at: [number, number] = [event.clientX - area.left - area.width / 2, event.clientY - area.top - area.height / 2]
  const scale = view.width / width()
  goal = {
    width: Math.min(widest(), limit((goal?.width ?? view.width) * Math.exp(step))),
    anchor: [view.x + at[0] * scale, view.y + at[1] * scale * MAP_ASPECT],
    at,
  }
  frame = requestAnimationFrame(glide)
}
/** Cada quadro anda um pedaço do que falta: o passo seco da roda do mouse vira um movimento só. */
function glide(now: number) {
  if (!goal) return
  const rest = Math.log(goal.width / view.width)
  const arrived = Math.abs(rest) < 0.004 || prefersStill()
  view.width = arrived ? goal.width : view.width * Math.exp(rest * 0.22)
  const scale = view.width / width()
  view.x = goal.anchor[0] - goal.at[0] * scale
  view.y = goal.anchor[1] - goal.at[1] * scale * MAP_ASPECT
  paint()
  unit.value = scale
  if (arrived) return stopWheel()
  if (now - gathered > 90) {
    gathered = now
    cluster()
  }
  frame = requestAnimationFrame(glide)
}
function stopWheel() {
  if (!goal) return
  goal = null
  cancelAnimationFrame(frame)
  cluster()
}
function open(group: Cluster) {
  if (dragged) {
    dragged = false
    return
  }
  const points = group.items.map(project)
  // No mesmo endereço, aproximar mais não separa ninguém.
  const together = points.every(([x, y]) => Math.hypot(x - points[0]![0], y - points[0]![1]) < closest() / 40)
  if (group.items.length === 1 || together || view.width <= closest() * 1.05) return emit('open', group.items.slice(0, 8))
  frameAround(points, view.width / 6)
}

/* ---------- desenho ---------- */

/** Igrejas de que só sabemos a região: estão na lista, e não no mapa. */
const unplaced = computed(() => props.results.filter(({ item }) => item.kind === 'church' && item.anywhere).length)
const countLabel = (count: number) => (directory.value.byDiocese ? t.common.dioceses(count) : t.common.churches(count))
const radius = (count: number) => (13 + Math.min(9, Math.sqrt(count) * 1.6)) * unit.value
const isActive = (group: Cluster) => Boolean(props.active && group.items.some((item) => item.key === props.active))

/** Um grupo de pontos na tela, em pixels a partir de uma origem que não anda com o mapa. */
const onScreen = ([x, y]: [number, number], scale: number): [number, number] => [x / scale, y / scale / MAP_ASPECT]

/** De longe, o nome da cidade; de perto, o da igreja e o da jurisdição. Nunca um por cima do outro. */
const labels = computed(() => {
  const { byDiocese, organizations } = directory.value
  const scale = unit.value
  const named = byDiocese ? scale * width() < 700 : streetZoom(scale) >= NAMES_FROM
  if (!named && (streetsOn.value || scale * width() >= 130)) return []
  const seen = new Set<string>()
  const requests: LabelRequest[] = []
  // A igreja escolhida na lista tem preferência quando falta espaço.
  for (const group of [...clusters.value].sort((a, b) => Number(isActive(b)) - Number(isActive(a)))) {
    const item = group.items[0]!
    const [x, y] = onScreen(group.at, scale)
    const base = y + (group.items.length > 1 ? 18 : 0)
    if (named) {
      if (group.items.length > 1) continue
      const detail = byDiocese ? undefined : organizationShort(organizations.get(item.organization), lang)
      requests.push({ key: item.key, x, y, title: wrapName(item.name), detail })
    } else if (item.city && !byDiocese && !seen.has(item.city)) {
      seen.add(item.city)
      requests.push({ key: item.city, x, y: base, title: [cityName(item.city, lang, item.region)] })
    }
    if (requests.length >= 80) break
  }
  return placeLabels(requests, pins.value)
})
const pins = computed(() => clusters.value.map((group) => pinBox(...onScreen(group.at, unit.value), group.items.length > 1)))

/** As ruas não escrevem onde já há ponto ou nome de igreja. */
function keepPlaces() {
  const scale = unit.value
  streets?.reserve(
    [...pins.value, ...labels.value.map(({ box }) => box)].map(([left, top, right, bottom]) => {
      const { lat, lng } = unproject([((left + right) / 2) * scale, ((top + bottom) / 2) * scale * MAP_ASPECT])
      return { center: [lng, lat] as [number, number], width: right - left, lines: Math.max(1, Math.round((bottom - top) / LINE_HEIGHT)) }
    }),
  )
}
watch([labels, pins], keepPlaces, { flush: 'post' })
</script>

<template>
  <div ref="root" class="mapa" :class="{ ruas: streetsOn }">
    <div ref="ground" class="chao" aria-hidden="true" />
    <svg
      ref="svg"
      class="mp"
      preserveAspectRatio="none"
      role="group"
      :aria-label="`${t.map.label}: ${directory.country.names[lang]}`"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    >
      <g v-if="map" class="ter">
        <path v-for="(path, index) in map.background" :key="`b${index}`" class="e b" :d="path" />
        <path v-for="[code, path] in map.shapes" :key="code" class="e" :class="{ f: code && code === region }" :d="path" />
      </g>
      <g class="cs" :style="{ opacity: settled ? 1 : 0 }">
        <text
          v-for="label in labels"
          :key="label.key"
          class="cid"
          :style="{ strokeWidth: 3.5 * unit, textAnchor: label.anchor }"
          :y="label.top * unit * MAP_ASPECT"
          :font-size="TITLE_SIZE * unit"
        >
          <tspan v-for="(line, index) in label.title" :key="index" :x="label.left * unit" :dy="index ? LINE_HEIGHT * unit : 0">{{ line }}</tspan>
          <tspan v-if="label.detail" class="jur" :x="label.left * unit" :dy="LINE_HEIGHT * unit" :font-size="DETAIL_SIZE * unit">{{ label.detail }}</tspan>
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
          <circle class="alvo" :cy="group.items.length > 1 ? 0 : -14 * unit" :r="22 * unit" />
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
      <b>{{ countLabel(results.length - unplaced) }}</b>
      <template v-if="unplaced">{{ ` ${t.map.unplaced(unplaced)}` }}</template>
      <small v-if="streetsOn">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>,
        <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>
      </small>
    </div>
    <slot />
  </div>
</template>
