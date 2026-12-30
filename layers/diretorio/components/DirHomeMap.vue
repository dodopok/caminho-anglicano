<script setup lang="ts">
import { project } from '../lib/geo'
import { hasMap, homePoint, rippleDelay, type WorldFile } from '../lib/map-shapes'
import { prefersStill } from '../lib/motion'
import { emptyFilters, regionWord } from '../lib/search'

/** Mapa do início: tocar num estado aproxima e abre as igrejas dele. */
const { t, lang, page, directory, load, goSearch, openItem } = useDirectory()
const map = useCountryMap()
const world = shallowRef<WorldFile | null>(null)
const svg = useTemplateRef<SVGSVGElement>('svg')

const country = computed(() => directory.value.country)
const drawn = computed(() => hasMap(country.value))
const hasRegions = computed(() => directory.value.regions.length > 0)
const prompt = computed(() => regionWord(t.home.tapRegion, directory.value, lang))
const hovered = ref('')
const target = ref('')

onMounted(async () => {
  if (!drawn.value) world.value = await loadFile<WorldFile>('planisferio').catch(() => null)
  // Os pontos chegam depois do desenho: a página não espera por eles.
  else if (directory.value.partial && !directory.value.byDiocese && !page.value.points) await load().catch(() => null)
})

const box = computed(() => map.value?.home?.box ?? map.value?.box)
const insets = computed(() =>
  (map.value?.home?.insets ?? []).map(({ path, frame: [left, top, right, bottom] }) => ({ path, x: left, y: top, width: right - left, height: bottom - top })),
)
const frame = computed(() => {
  if (!box.value) return null
  const [left, top, right, bottom] = box.value
  const margin = (right - left) * 0.03
  const width = right - left + 2 * margin
  // O Chile é tão estreito que, só pela largura, os pontos sumiriam.
  return { viewBox: `${left - margin} ${top - margin} ${width} ${bottom - top + 2 * margin}`, width, dots: Math.max(width, (bottom - top) / 2) }
})
/** Em Mônaco ou em Gibraltar, uma casa decimal já é um bairro inteiro. */
const exact = (value: number) => value.toFixed((frame.value?.width ?? 100) < 60 ? 3 : 1)
const count = (code: string) => directory.value.totals.regions[code] ?? 0
const countLabel = (value: number) => (directory.value.byDiocese ? t.common.dioceses(value) : t.common.churches(value))
const regions = computed(() =>
  (map.value?.shapes ?? []).map(([code, path]) => {
    const name = directory.value.regions.find((region) => region.code === code)?.names[lang] ?? ''
    return { code, path, name, count: count(code), label: `${name}: ${countLabel(count(code))}` }
  }),
)
/** Um ponto por igreja; onde são milhares, um por área, maior onde há mais. */
const dots = computed(() =>
  map.value && !page.value.points
    ? directory.value.items
        .filter((item) => !item.anywhere)
        .map((item) => {
          const at = homePoint(project(item), map.value!)
          return { item, x: exact(at[0]), y: exact(at[1]), delay: `${rippleDelay(at, box.value!)}ms` }
        })
    : [],
)
const areas = computed(() =>
  map.value
    ? (page.value.points ?? []).map(([lat, lng, count]) => {
        const at = homePoint(project({ lat, lng }), map.value!)
        return {
          key: `${lat}|${lng}`,
          x: exact(at[0]),
          y: exact(at[1]),
          size: dotSize.value * Math.min(3.2, 0.55 + Math.sqrt(count) / 3.4),
          delay: `${rippleDelay(at, box.value!)}ms`,
        }
      })
    : [],
)
const dotSize = computed(() =>
  country.value.code === 'BR' ? 4.2 : ((frame.value?.dots ?? 100) / 110) * (directory.value.totals.items > 100 && hasRegions.value ? 0.8 : 1.5),
)
const legend = computed(() => regions.value.find((region) => region.code && region.code === hovered.value)?.label ?? '')

const enter = (code: string) => goSearch(emptyFilters({ region: code }))

/** Aproxima do estado tocado antes de abrir a lista. */
function dive(code: string, event: Event) {
  const element = svg.value
  const shape = event.currentTarget as SVGGElement
  if (!element || target.value) return
  if (prefersStill()) return enter(code)
  target.value = code
  const { x, y, width, height } = shape.getBBox()
  const base = element.viewBox.baseVal
  const from = [base.x, base.y, base.width, base.height]
  const ratio = base.height / base.width
  const wide = Math.max(width * 1.35, (height * 1.35) / ratio)
  const to = [x + width / 2 - wide / 2, y + height / 2 - (wide * ratio) / 2, wide, wide * ratio]
  const start = performance.now()
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / 420)
    const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2
    element.setAttribute('viewBox', from.map((value, index) => value + (to[index]! - value) * eased).join(' '))
    if (progress < 1) requestAnimationFrame(step)
    else enter(code)
  }
  requestAnimationFrame(step)
}
</script>

<template>
  <div class="vit">
    <svg v-if="!drawn && world" :viewBox="`0 0 1000 ${world.height}`" class="mund" role="img" :aria-label="country.names[lang]">
      <path v-for="[code, path] in world.shapes" :key="code" :d="path" :class="{ on: code === country.code }" />
    </svg>
    <svg
      v-else-if="frame && map"
      ref="svg"
      :viewBox="frame.viewBox"
      :class="{ zum: target }"
      role="group"
      :aria-label="`${t.map.label}: ${country.names[lang]}`"
      :style="{ '--sw': frame.width / 330 }"
      @pointerleave="hovered = ''"
    >
      <template v-if="hasRegions">
        <g
          v-for="region in regions"
          :key="region.code"
          class="uf"
          :class="{ alvo: target === region.code }"
          v-bind="region.count ? { tabindex: 0, role: 'link', 'aria-label': region.label } : { 'aria-hidden': true }"
          @click="region.count && dive(region.code, $event)"
          @keydown.enter="region.count && dive(region.code, $event)"
          @pointerover="hovered = region.code"
          @focusin="hovered = region.code"
        >
          <path :d="region.path" :class="{ vz0: !region.count }" />
        </g>
      </template>
      <path v-for="[code, path] in hasRegions ? [] : map.shapes" v-else :key="code" class="cont" :d="path" />
      <g v-for="inset in insets" :key="inset.path">
        <rect class="qd" :x="inset.x" :y="inset.y" :width="inset.width" :height="inset.height" />
        <path class="cont" :d="inset.path" />
      </g>
      <template v-if="hasRegions">
        <circle v-for="area in areas" :key="area.key" class="pt1" :style="{ '--d': area.delay }" :cx="area.x" :cy="area.y" :r="area.size" />
        <circle
          v-for="dot in dots"
          :key="dot.item.key"
          :class="country.code === 'BR' ? 'pt1' : 'lz'"
          :style="{ '--d': dot.delay }"
          :cx="dot.x"
          :cy="dot.y"
          :r="dotSize"
        />
      </template>
      <template v-else>
        <circle
          v-for="dot in dots"
          :key="dot.item.key"
          class="lz"
          :style="{ '--d': dot.delay }"
          :cx="dot.x"
          :cy="dot.y"
          :r="dotSize"
          tabindex="0"
          role="button"
          :aria-label="dot.item.name"
          @click="openItem(dot.item)"
          @keydown.enter="openItem(dot.item)"
        />
      </template>
    </svg>
    <div v-else class="dir-map-wait" />
    <div v-if="drawn && hasRegions" class="leg">
      <span
        ><strong v-if="legend">{{ legend }}</strong
        ><template v-else>{{ prompt }}</template></span
      >
    </div>
  </div>
</template>
