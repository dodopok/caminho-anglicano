<script setup lang="ts">
import { cityLabel, cityName, organizationShort, type Item } from '../lib/directory'
import { distanceLabel, project } from '../lib/geo'
import { animate, isCompact } from '../lib/motion'
import { capitalize } from '../lib/normalize'
import {
  countWithoutTimes,
  cloneFilters,
  emptyFilters,
  filtersFromQuery,
  filtersToQuery,
  groupResults,
  hasFilters,
  isArea,
  localWords,
  placeLabel,
  search,
  tagsOf,
  titleOf,
  wayOut,
  type Filters,
  type Result,
  type Tag,
} from '../lib/search'

/** Resultados: lista e mapa lado a lado; no celular, um de cada vez. */
const { t, lang, directory, cities, load, loadCities, loadPostalCodes, saved, mounted, origin, sheet, openSheet, openItem, link, now } = useDirectory()
const route = useRoute()
const router = useRouter()

const FIRST_PAGE = 30
const filters = shallowRef(emptyFilters())
const results = shallowRef<Result[]>([])
const loading = ref(true)
const failed = ref(false)
const limit = ref(FIRST_PAGE)
const showMap = useState('directory-show-map', () => false)
const map = useTemplateRef<{ refit: () => void }>('map')

/** O endereço manda: ler, voltar e avançar passam por aqui. */
async function readAddress(): Promise<void> {
  const { query } = route
  const postalCodes = await loadPostalCodes(typeof query.q === 'string' ? query.q : '')
  // O endereço mudou enquanto a tabela chegava: vale o de agora.
  if (query !== route.query) return readAddress()
  filters.value = filtersFromQuery(query, { directory: directory.value, cities: cities.value, postalCodes, lang })
  limit.value = FIRST_PAGE
}
async function start() {
  failed.value = false
  loading.value = true
  try {
    await Promise.all([load(), loadCities()])
    await readAddress()
    loading.value = false
  } catch {
    failed.value = true
  }
}
onMounted(start)
watch(
  () => route.query,
  (query) => {
    // A própria página acabou de escrever este endereço: não há o que reler.
    const written = new URLSearchParams(filtersToQuery(filters.value, lang)).toString()
    if (!loading.value && new URLSearchParams(query as Record<string, string>).toString() !== written) readAddress().catch(() => (failed.value = true))
  },
)
onBeforeUnmount(() => (origin.value = null))
watch(filters, (value) => (origin.value = value.place), { immediate: true })
/** Cada filtro é uma lista nova: ela surge de novo, mesmo com igrejas que já estavam na tela. */
const round = ref(0)
watch(filters, () => round.value++)

function apply(change: (next: Filters) => void) {
  const next = cloneFilters(filters.value)
  change(next)
  filters.value = next
  limit.value = FIRST_PAGE
  peeked.value = []
  void router.replace({ path: route.path, query: filtersToQuery(next, lang) })
}
shareDirectorySearch({ filters, results, apply })

watchEffect(() => {
  results.value = loading.value ? [] : search(filters.value, directory.value, saved.value)
})
const groups = computed(() => {
  let left = limit.value
  let order = 0
  return groupResults(results.value, filters.value, directory.value, t, lang).flatMap((group) => {
    const shown = group.results.slice(0, Math.max(0, left))
    left -= shown.length
    return shown.length
      ? [{ title: group.title, total: group.results.length, results: shown.map((result) => ({ ...result, order: Math.min(order++, 9) })) }]
      : []
  })
})

const place = computed(() => filters.value.place)
const title = computed(() => titleOf(filters.value, directory.value, t, lang))
const tags = computed(() => tagsOf(filters.value, directory.value, t, lang))
const activeCount = computed(() => tags.value.filter((tag) => tag.filter).length)
const typed = computed(() => {
  const { text, region } = filters.value
  const where = place.value
    ? place.value.postalCode
      ? place.value.name
      : placeLabel(place.value, lang)
    : region
      ? (tags.value.find((tag) => tag.id === 'region')?.label ?? '')
      : ''
  return [text, where].filter(Boolean).join(' · ')
})
const alternatives = computed(() => (results.value.length || loading.value ? [] : wayOut(filters.value, directory.value, t, lang, saved.value)))
const withoutTimes = computed(() => (loading.value || directory.value.byDiocese ? 0 : countWithoutTimes(filters.value, directory.value, saved.value)))
const showWithoutTimes = () => apply((next) => Object.assign(next, { days: [], period: null, withTimes: false } satisfies Partial<Filters>))
const nearest = computed(() => results.value.find((result) => result.distance != null))
const fromHere = computed(() => (place.value ? cityName(place.value.name, lang, place.value.region) : ''))

const note = computed(() => {
  if (!place.value || loading.value) return ''
  if (directory.value.byDiocese) return directory.value.country.britain ? t.results.dioceseNoteBritain : t.results.dioceseNote
  if (place.value.postalCode) return localWords(t.results.postalCodeNote, directory.value, lang)
  const first = nearest.value
  if (place.value.churches || !first || activeCount.value || filters.value.text) return ''
  if (isArea(place.value) && first.distance! < 90) return ''
  return t.results.noneInCity(
    fromHere.value,
    cityLabel(first.item, directory.value, t.church.cityUnknown),
    distanceLabel(first.distance!, lang, directory.value.country.miles),
  )
})
/** Sem igreja por perto, dá para orar com a que está mais próxima. */
const farAway = computed(() => !directory.value.byDiocese && place.value && !place.value.postalCode && (nearest.value?.distance ?? 0) > 50)
const missingIn = computed(() =>
  place.value && !place.value.postalCode ? fromHere.value : filters.value.region ? (tags.value.find((tag) => tag.id === 'region')?.label ?? '') : '',
)
const today = computed(() => new Date(now.value).getDay())

const commonOrganizations = computed(() => {
  const count = new Map<string, number>()
  for (const { item } of results.value.slice(0, 200)) count.set(item.organization, (count.get(item.organization) ?? 0) + 1)
  return [...count.keys()]
    .filter((slug) => !directory.value.organizations.get(slug)?.independent)
    .sort((a, b) => count.get(b)! - count.get(a)!)
    .slice(0, 3)
})

/** Atalhos de um toque; o resto fica na folha de filtros. */
const quick = computed(() => {
  const { days, english, withTimes, women, organization } = filters.value
  const list: Array<{ id: string; label: string; icon?: 'heart'; pressed: boolean; toggle: (next: Filters) => void }> = []
  if (directory.value.byDiocese) {
    if (!women) list.push({ id: 'women', label: t.filters.womenYes, pressed: false, toggle: (next) => (next.women = 'yes') })
  } else {
    // Com muita igreja sem horário no país, o atalho mais útil é a jurisdição: as que mais aparecem no que foi buscado.
    if (!organization && !directory.value.mostTimes)
      for (const slug of commonOrganizations.value)
        list.push({
          id: slug,
          label: organizationShort(directory.value.organizations.get(slug), lang),
          pressed: false,
          toggle: (next) => (next.organization = slug),
        })
    if (directory.value.hasTimes && !days.length) {
      list.push({ id: 'sunday', label: t.filters.sunday, pressed: false, toggle: (next) => (next.days = [0]) })
      if (mounted.value && today.value) list.push({ id: 'today', label: t.filters.today, pressed: false, toggle: (next) => (next.days = [today.value]) })
    }
    if (!english && lang === 'en' && directory.value.country.code === 'BR')
      list.push({ id: 'english', label: t.filters.inEnglish, pressed: false, toggle: (next) => (next.english = true) })
  }
  if (mounted.value && saved.value.size && !filters.value.saved)
    list.push({ id: 'saved', label: `${t.filters.saved} (${saved.value.size})`, icon: 'heart', pressed: false, toggle: (next) => (next.saved = true) })
  if (directory.value.hasTimes && !withTimes) list.push({ id: 'times', label: t.filters.withTimes, pressed: false, toggle: (next) => (next.withTimes = true) })
  return list
})
const remove = (tag: Tag) => apply(tag.remove)

/* ---------- mapa ---------- */

/** O que o mapa enquadra: o lugar buscado e as igrejas mais perto dele. */
const focus = computed<Array<[number, number]>>(() => {
  const { byDiocese } = directory.value
  const located = results.value.filter((result) => !result.item.anywhere)
  if (place.value) {
    const first = located[0]?.distance ?? 0
    const near = byDiocese ? located.slice(0, 4) : located.filter((result) => (result.distance ?? 0) <= (first > 50 ? first * 1.2 : 40))
    return [...(near.length ? near : located.slice(0, 1)).map((result) => project(result.item)), project(place.value)]
  }
  if (!hasFilters(filters.value)) return []
  const inRegion = filters.value.region && byDiocese ? located.filter((result) => result.item.region === filters.value.region) : located
  return (inRegion.length ? inRegion : located).map((result) => project(result.item))
})
const minimum = computed(() => (place.value ? (directory.value.byDiocese ? (directory.value.regions.length ? 120 : 24) : 2.4) : 8))

const hovered = ref<string | null>(null)
const activeKey = computed(() => (sheet.value?.kind === 'item' ? sheet.value.key : (peeked.value[0]?.key ?? hovered.value)))

/** No celular, tocar num ponto mostra um cartão sem sair do mapa. */
const peeked = shallowRef<Item[]>([])
const peek = useTemplateRef<HTMLElement>('peek')
async function onOpen(items: Item[]) {
  if (!isCompact()) return openItem(items[0]!)
  peeked.value = items
  await nextTick()
  animate(
    peek.value,
    [
      { transform: 'translateY(24px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 260 },
  )
}
function swap() {
  showMap.value = !showMap.value
  scrollTo({ top: 0 })
  requestAnimationFrame(() => map.value?.refit())
}
const heading = computed(() => capitalize(title.value))
</script>

<template>
  <DirProvince v-if="directory.country.coverage === 1" page />
  <div v-else class="busca">
    <div class="in">
      <div class="lin">
        <DirSearchBox :value="typed" @clear="apply((next) => Object.assign(next, emptyFilters()))" />
        <div class="barf">
          <div class="fil">
            <button type="button" class="chip bf" @click="openSheet({ kind: 'filters' })">
              <DirIcon name="filters" />{{ t.filters.title }}<i v-if="activeCount">{{ activeCount }}</i>
            </button>
            <template v-for="tag in tags" :key="tag.id">
              <button v-if="tag.filter" type="button" class="chip at" :aria-label="`${t.filters.remove}: ${tag.label}`" @click="remove(tag)">
                {{ capitalize(tag.label) }}<DirIcon name="close" />
              </button>
            </template>
            <button v-for="chip in quick" :key="chip.id" type="button" class="chip" aria-pressed="false" @click="apply(chip.toggle)">
              <DirIcon v-if="chip.icon" :name="chip.icon" />{{ chip.label }}
            </button>
          </div>
          <button id="bvis" type="button" @click="swap">
            <DirIcon :name="showMap ? 'list' : 'map'" /><span>{{ showMap ? t.map.list : t.map.map }}</span>
          </button>
        </div>
      </div>
      <div class="cabb">
        <h1>{{ heading }}</h1>
      </div>
      <div class="duo" :class="showMap ? 'k' : 'l'">
        <div class="res" aria-live="polite">
          <div v-if="failed" class="vaz">
            <h2>{{ t.common.loadFailed }}</h2>
            <button type="button" class="bt p1" @click="start">{{ t.common.tryAgain }}</button>
          </div>
          <p v-else-if="loading" class="esp1"><DirSearching />{{ t.common.loading }}</p>

          <div v-else-if="!results.length" class="vaz">
            <h2>{{ t.results.none }}</h2>
            <p v-if="alternatives.length">{{ t.results.noneHint }}</p>
            <div class="ac">
              <button v-for="{ tag, count } in alternatives" :key="tag.id" type="button" class="chip" @click="remove(tag)">
                {{ t.results.without }} {{ tag.label }}: {{ directory.byDiocese ? t.common.dioceses(count) : t.common.churches(count) }}
              </button>
              <button type="button" class="chip" @click="apply((next) => Object.assign(next, emptyFilters()))">{{ t.filters.clear }}</button>
            </div>
            <p>{{ t.home.addTitle }}</p>
            <NuxtLink class="bt p1" style="justify-self: start" :to="link({ view: 'add' })"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
          </div>

          <template v-else>
            <p v-if="note" class="nota">{{ note }}</p>
            <DirOrdo v-if="farAway" :organization="nearest?.item.organization" medium="cidade" short :title="t.ordo.farAway" />
            <p class="mut" style="padding-top: 10px">
              <strong style="color: var(--ink)">{{ directory.byDiocese ? t.common.dioceses(results.length) : t.common.churches(results.length) }}</strong>
              <template v-if="place"> · {{ place.postalCode ? t.results.byDistance : t.results.fromCentre(fromHere) }}</template>
              <template v-else-if="!directory.byDiocese"> · {{ t.results.byCity }}</template>
            </p>
            <div v-if="withoutTimes" class="mut">
              <p>{{ t.results.withoutTimes(withoutTimes) }}</p>
              <button type="button" class="lk" @click="showWithoutTimes">{{ t.results.showThem }}</button>
            </div>
            <template v-for="group in groups" :key="group.title">
              <h2 class="gh">
                {{ group.title }}<span>{{ group.total }}</span>
              </h2>
              <DirItemCard
                v-for="{ item, distance, order } in group.results"
                :key="`${round}-${item.key}`"
                :item="item"
                :distance="distance"
                :from="place"
                :order="order"
                :days="filters.days"
                :active="activeKey === item.key"
                @pointerenter="$event.pointerType === 'mouse' && (hovered = item.key)"
              />
            </template>
            <div v-if="missingIn" class="flt">
              <p>{{ directory.byDiocese ? t.results.missingChurchDiocese(missingIn) : t.results.missingChurch(missingIn) }}</p>
              <NuxtLink class="bt p3" :to="{ path: link({ view: 'add' }), query: place ? { city: placeLabel(place, lang) } : {} }"
                ><DirIcon name="plus" />{{ t.results.missingAdd }}</NuxtLink
              >
            </div>
            <button v-if="results.length > limit" type="button" class="bt p3" style="margin-top: 18px; width: 100%" @click="limit += 40">
              {{ t.results.more }} ({{ results.length - limit }})
            </button>
          </template>
        </div>
        <DirMap ref="map" :results="results" :region="filters.region" :active="activeKey" :focus="focus" :minimum="minimum" @open="onOpen">
          <div v-if="peeked.length" ref="peek" class="esp">
            <button type="button" class="fe" :aria-label="t.common.close" @click="peeked = []"><DirIcon name="close" /></button>
            <div class="rol"><DirItemCard v-for="item in peeked" :key="item.key" :item="item" :days="filters.days" /></div>
          </div>
        </DirMap>
      </div>
    </div>
  </div>
</template>
