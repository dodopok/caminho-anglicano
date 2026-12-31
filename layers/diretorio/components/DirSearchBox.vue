<script setup lang="ts">
import { normalize } from '../lib/normalize'
import { isCompact } from '../lib/motion'
import { postalFile, type PostalRow } from '../lib/postal'
import { pathFor } from '../lib/routes'
import { emptyFilters, exactName, filtersToQuery, localWords, search, similarCities, translateCity, understand, type Filters, type Place } from '../lib/search'
import { deadEnd, shortcuts, typedSuggestions, type Suggestion, type SuggestionContext, type WorldContext } from '../lib/suggestions'
import type { CityRow } from '../lib/types'

/** Busca única: cidade, CEP, nome da igreja ou uma frase. No celular, abre em tela cheia. */
const props = withDefaults(defineProps<{ value?: string }>(), { value: '' })
const emit = defineEmits<{ clear: [] }>()

const context = useDirectory()
const { t, lang, directory, cities, link, itemLink, openSheet, loadCities, loadPostalCodes } = context
const router = useRouter()

const id = 'dir-search'
const input = useTemplateRef<HTMLInputElement>('input')
const typed = ref(props.value)
watch(
  () => props.value,
  (value) => (typed.value = value),
)
const open = ref(false)
const full = ref(false)
/** Ao focar com o texto da busca atual, primeiro os atalhos; ao digitar, as sugestões. */
const touched = ref(false)
const ready = ref(false)
const world = shallowRef<WorldContext>({ countries: [], mainCities: {} })
const recent = shallowRef<ReturnType<typeof recentSearches>>([])
const near = useNearMe((place) => go(emptyFilters({ place }), ''))

useHead({ bodyAttrs: { class: computed(() => (full.value ? 'dir-locked' : '')) } })
/** Em tela cheia, a caixa ocupa só o que o teclado do celular deixa livre. */
const visible = ref<{ '--vvh': string; '--vvt': string }>()
const measure = () => {
  const view = window.visualViewport
  if (view) visible.value = { '--vvh': `${view.height}px`, '--vvt': `${view.offsetTop}px` }
}
watch(full, (value) => {
  for (const name of ['resize', 'scroll'] as const) window.visualViewport?.[value ? 'addEventListener' : 'removeEventListener'](name, measure)
  if (value) measure()
})
onBeforeUnmount(() => {
  for (const name of ['resize', 'scroll'] as const) window.visualViewport?.removeEventListener(name, measure)
})
const { fullscreen } = useDirectoryFrame()
watch(full, (value) => (fullscreen.value = value))
onBeforeUnmount(() => (fullscreen.value = false))

const placeholder = computed(() => {
  if (directory.value.byDiocese) return t.search.placeholderDiocese
  return localWords(t.search.placeholderShort, directory.value, lang)
})

/** Ao digitar um código postal, a parte da tabela onde ele está. Até ela chegar, nada de "não achamos". */
const postalPart = computed(() => postalFile(typed.value, directory.value.country.code))
const postal = shallowRef<{ part: string | null; rows: PostalRow[] }>({ part: null, rows: [] })
const locating = computed(() => postalPart.value !== null && postal.value.part !== postalPart.value)
watch(
  postalPart,
  async (part) => {
    if (!part) return
    const rows = await loadPostalCodes(typed.value).catch(() => [])
    if (postalPart.value === part) postal.value = { part, rows }
  },
  { immediate: import.meta.client },
)

const suggestionContext = computed<SuggestionContext>(() => ({ directory: directory.value, cities: cities.value, postalCodes: postal.value.rows, t, lang }))
const isBlank = computed(() => !touched.value || translateCity(normalize(typed.value)).length < 2)
const found = computed(() => (ready.value && !isBlank.value && !locating.value ? typedSuggestions(typed.value, world.value, suggestionContext.value) : []))
const nothing = computed(() => ready.value && !isBlank.value && !locating.value && !found.value.length)
const groups = computed(() => {
  if (!open.value || near.status.value !== 'idle') return []
  if (isBlank.value) return shortcuts(recent.value, suggestionContext.value)
  return nothing.value ? deadEnd(suggestionContext.value) : found.value
})
const { active, onArrows, chooseActive, activeId } = useListbox(groups, id, choose)

async function prepare() {
  try {
    const [, countries, mainCities] = await Promise.all([loadCities(), loadCountries(), loadFile<Record<string, CityRow[]>>('cidades/principais')])
    world.value = { countries, mainCities }
  } catch {
    // Sem a lista de países, a busca neste país segue igual.
  }
  ready.value = true
}

function start() {
  recent.value = recentSearches(directory.value.country.code)
  touched.value = false
  near.status.value = 'idle'
  open.value = true
  if (isCompact()) full.value = true
  if (typed.value) input.value?.select()
  void prepare()
}
function close() {
  open.value = false
  full.value = false
  active.value = -1
  input.value?.blur()
}
function cancel() {
  close()
  typed.value = props.value
}
/** O toque na sugestão tira o foco do campo antes do clique: espera um pouco. */
const onBlur = () => setTimeout(() => !full.value && document.activeElement !== input.value && (open.value = false), 150)

function go(filters: Filters, text: string) {
  close()
  context.goSearch(filters, text)
}

function goAbroad(code: { code: string; slug: string; slugEn: string }, place?: Place) {
  rememberCountry(code.code)
  const path = pathFor({ view: place ? 'search' : 'home' }, code, lang)
  void router.push(place ? { path, query: filtersToQuery(emptyFilters({ place }), lang) } : path)
}

function choose({ action }: Pick<Suggestion, 'action'>) {
  if (action.type === 'near') return void near.start()
  close()
  switch (action.type) {
    case 'search':
      return context.goSearch(action.filters, action.typed)
    // Quem escolhe uma igreja pelo nome quer a página dela, não uma folha sobre a busca.
    case 'item':
      return void router.push(itemLink(action.item))
    case 'organization':
      return void router.push(link({ view: 'organization', slug: action.slug }))
    case 'country':
      return goAbroad(action.country, action.place)
    case 'quiz':
    case 'add':
      return void router.push(link({ view: action.type }))
    case 'countries':
      return openSheet({ kind: 'countries' })
  }
}

async function submit() {
  if (chooseActive()) return
  const text = typed.value.trim()
  if (!text) return go(emptyFilters(), '')
  const [, postalCodes] = await Promise.all([loadCities(), loadPostalCodes(text)])
  const church = exactName(text, directory.value)
  if (church) return choose({ action: { type: 'item', item: church } })
  const filters = understand(text, { directory: directory.value, cities: cities.value, postalCodes, lang })
  // Só um nome que não existe: tenta a cidade com a grafia mais parecida.
  if (filters.text && !search(filters, directory.value).length) {
    const similar = similarCities(cities.value, translateCity(normalize(text)))[0]
    if (similar) return go(emptyFilters({ place: similar }), text)
  }
  go(filters, text)
}

function clear() {
  typed.value = ''
  if (!full.value) emit('clear')
  touched.value = true
  void nextTick(() => input.value?.focus())
}
function clearRecent() {
  forgetSearches(directory.value.country.code)
  recent.value = []
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="cx" :class="{ cheia: full }" :style="full ? visible : undefined">
    <form class="cxf" role="search" autocomplete="off" @submit.prevent="submit">
      <button type="button" class="vt" :aria-label="t.add.back" @click="cancel"><DirIcon name="back" /></button>
      <DirIcon name="search" />
      <input
        ref="input"
        v-model="typed"
        type="text"
        name="q"
        enterkeyhint="search"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        role="combobox"
        :aria-expanded="groups.length > 0"
        :aria-controls="id"
        :aria-activedescendant="activeId"
        aria-autocomplete="list"
        :aria-label="localWords(t.search.placeholder, directory, lang)"
        :placeholder="placeholder"
        @focus="start"
        @input="((touched = true), (open = true))"
        @blur="onBlur"
        @keydown.esc="cancel"
        @keydown="onArrows"
      />
      <button v-if="typed" type="button" class="x" :aria-label="t.filters.clear" @click="clear"><DirIcon name="close" /></button>
      <button class="bt p1" :aria-label="t.search.submit">
        <DirIcon name="arrow" /><span>{{ t.search.submit }}</span>
      </button>
    </form>
    <DirSuggestions
      v-if="open && (groups.length || near.status.value !== 'idle')"
      :id="id"
      :groups="groups"
      :active="active"
      :label="t.search.submit"
      @mousedown="!full && $event.preventDefault()"
      @choose="choose"
      @clear-recent="clearRecent"
    >
      <DirNearMe v-if="near.status.value !== 'idle'" :status="near.status.value" @choose="go(emptyFilters({ place: $event }), '')" />
      <div v-if="nothing" class="nadq">
        <b>{{ t.search.nothing(typed.trim()) }}</b>
        <p>{{ t.search.nothingHint }}</p>
      </div>
    </DirSuggestions>
  </div>
</template>
