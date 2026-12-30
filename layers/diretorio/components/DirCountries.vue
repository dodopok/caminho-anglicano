<script setup lang="ts">
import type { WorldFile } from '../lib/map-shapes'
import { prefersStill } from '../lib/motion'
import { normalize } from '../lib/normalize'
import type { CountrySummary } from '../lib/types'

/** Escolher o país: pelo nome ou tocando no mapa-múndi. */
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, goCountry, warmCountry } = useDirectory()

const countries = shallowRef<CountrySummary[]>([])
const world = shallowRef<WorldFile | null>(null)
const failed = ref(false)
const typed = ref('')
/** O planisfério mostra o Reino Unido inteiro; aqui ele se divide em nações. */
const onlyBritain = ref(false)
const list = useTemplateRef<HTMLElement>('list')

const NATIONS = ['ENG', 'SCT', 'WLS', 'IE']
/** A página destes já fica pronta ao abrir a lista; a dos outros, ao encostar no nome. */
const MOST_CHOSEN = ['BR', 'US', 'ENG', 'CA', 'AU']
const current = computed(() => directory.value.country)

async function start() {
  failed.value = false
  try {
    countries.value = await loadCountries()
    for (const country of countries.value) if (MOST_CHOSEN.includes(country.code)) warmCountry(country)
  } catch {
    failed.value = true
  }
  world.value = await loadFile<WorldFile>('planisferio').catch(() => null)
}
onMounted(start)

const coverage = computed(() => new Map(countries.value.map((country) => [country.code, country.coverage])))
const shapes = computed(() =>
  (world.value?.shapes ?? []).map(([code, path]) => ({
    code,
    path,
    level: code === 'GB' ? (coverage.value.get('ENG') ?? 0) : (coverage.value.get(code) ?? 0),
    on: code === current.value.code || (code === 'GB' && Boolean(current.value.britain) && current.value.code !== 'IE'),
  })),
)
const britainTyped = computed(() => /^(reino|united k|uk$|gra bretanha|great b|britain)/.test(normalize(typed.value)))
const groups = computed(() => {
  const key = normalize(typed.value)
  const britain = onlyBritain.value || britainTyped.value
  const matches = (country: CountrySummary) => {
    if (britain) return NATIONS.includes(country.code)
    return (
      !key ||
      [country.names.pt, country.names.en].some((name) =>
        normalize(name)
          .split(' ')
          .some((_, index, words) => words.slice(index).join(' ').startsWith(key)),
      )
    )
  }
  return ([3, 2, 1] as const)
    .map((level) => {
      const found = countries.value.filter((country) => country.coverage === level && matches(country))
      return {
        title: britain ? t.country.unitedKingdom : t.country.groups[3 - level],
        countries:
          level === 1
            ? found.sort((a, b) => a.names[lang].localeCompare(b.names[lang]))
            : found.sort((a, b) => (b.churches ?? b.dioceses ?? 0) - (a.churches ?? a.dioceses ?? 0)),
      }
    })
    .filter((group) => group.countries.length)
})

function pick(country: CountrySummary) {
  emit('close')
  goCountry(country)
}
function tapMap(code: string) {
  if (code === 'GB') {
    onlyBritain.value = true
    typed.value = ''
    list.value?.scrollIntoView({ block: 'start', behavior: prefersStill() ? 'auto' : 'smooth' })
    return
  }
  const country = countries.value.find((entry) => entry.code === code)
  if (country) pick(country)
}
</script>

<template>
  <DirSheetHeader @close="emit('close')">
    <template #label>{{ t.country.change }}</template>
    <template #title>{{ t.country.title }}</template>
  </DirSheetHeader>
  <div class="fc pk">
    <label class="bpais"
      ><DirIcon name="search" /><input
        v-model="typed"
        type="search"
        :placeholder="t.country.placeholder"
        :aria-label="t.country.placeholder"
        autocomplete="off"
        @input="onlyBritain = false"
    /></label>
    <div v-if="world" class="plan">
      <svg :viewBox="`0 0 1000 ${world.height}`" role="img" :aria-label="t.country.mapLabel">
        <path v-for="shape in shapes" :key="shape.code" :d="shape.path" :class="[`n${shape.level}`, { on: shape.on }]" @click="tapMap(shape.code)" />
      </svg>
      <p class="lgm">
        <span v-for="(entry, index) in t.country.legend" :key="entry" :class="`n${3 - index}`">{{ entry }}</span>
      </p>
    </div>
    <div ref="list" class="lp">
      <section v-for="group in groups" :key="group.title">
        <h3>{{ group.title }}</h3>
        <ul>
          <li v-for="country in group.countries" :key="country.code">
            <button type="button" :aria-current="country.code === current.code ? 'true' : undefined" @pointerdown="warmCountry(country)" @click="pick(country)">
              {{ country.names[lang] }}<DirIcon v-if="country.code === current.code" name="check" />
            </button>
          </li>
        </ul>
      </section>
      <template v-if="failed"
        ><p>{{ t.common.loadFailed }}</p>
        <button type="button" class="bt p1" @click="start">{{ t.common.tryAgain }}</button></template
      >
      <p v-else-if="!countries.length" class="esp1"><DirSearching />{{ t.common.loading }}</p>
      <p v-else-if="!groups.length">{{ t.country.nothing(typed) }}</p>
    </div>
  </div>
</template>
