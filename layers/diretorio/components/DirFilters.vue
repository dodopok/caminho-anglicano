<script setup lang="ts">
import { answersOf, organizationName, sortedOrganizations } from '../lib/directory'
import { capitalize } from '../lib/normalize'
import { cloneFilters, emptyFilters, hasFilters, matches, tagsOf, toggled, type Filters } from '../lib/search'
import type { Marriage, Tradition } from '../lib/types'

/** Todos os filtros numa folha só. Cada toque já vale na lista, e o botão diz quantas sobraram. */
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, saved } = useDirectory()
const { filters, results, apply } = useDirectorySearch()

interface Option {
  id: string
  label: string
  on: boolean
  count: number
  toggle: (next: Filters) => void
}
interface Group {
  title: string
  options: Option[]
}

const countWith = (change: (next: Filters) => void) => {
  const next = cloneFilters(filters.value)
  change(next)
  return directory.value.items.filter((item) => matches(item, next, directory.value, saved.value)).length
}
/** `set` liga o filtro; `clear` desliga. O número é o de resultados com ele ligado. */
const option = (id: string, label: string, on: boolean, set: (next: Filters) => void, clear: (next: Filters) => void): Option => ({
  id,
  label,
  on,
  count: countWith(set),
  toggle: on ? clear : set,
})
/** Uma escolha entre várias que podem somar. O número é o dela sozinha: marcar outra só aumenta a lista. */
function choice<K extends 'days' | 'periods' | 'traditions' | 'marriages' | 'organizations'>(key: K, value: Filters[K][number], label: string): Option {
  const only = [value] as Filters[K]
  return {
    id: `${key}-${value}`,
    label,
    on: (filters.value[key] as unknown[]).includes(value),
    count: countWith((next) => (next[key] = only)),
    toggle: (next) => (next[key] = toggled(next[key] as Array<typeof value>, value) as Filters[K]),
  }
}
/** Sim e não se excluem: marcar um desmarca o outro. */
const women = (value: 'yes' | 'no', label: string): Option =>
  option(
    `women-${value}`,
    label,
    filters.value.women === value,
    (next) => (next.women = value),
    (next) => (next.women = null),
  )
const flag = (key: 'withTimes' | 'english' | 'saved', label: string): Option =>
  option(
    key,
    label,
    filters.value[key],
    (next) => (next[key] = true),
    (next) => (next[key] = false),
  )

const traditions = computed(() => new Set(directory.value.items.flatMap((item) => answersOf(item, directory.value).tradition?.value?.flat() ?? [])))
const marriages = computed(() => new Set(directory.value.items.map((item) => answersOf(item, directory.value).marriage?.value)))

const groups = computed<Group[]>(() => {
  const { byDiocese, hasTimes } = directory.value
  const days: Option[] = t.days.long.map((name, day) => choice('days', day, capitalize(name)))
  return [
    { title: byDiocese ? '' : t.filters.day, options: hasTimes ? days : [] },
    {
      title: t.filters.time,
      options: !hasTimes ? [] : (['morning', 'afternoon', 'evening'] as const).map((period) => choice('periods', period, t.filters[period])),
    },
    {
      title: t.filters.tradition,
      options: (Object.keys(t.traditions) as Tradition[])
        .filter((value) => traditions.value.has(value))
        .map((value) => choice('traditions', value, t.traditions[value])),
    },
    { title: t.filters.women, options: [women('yes', t.filters.womenYes), women('no', t.filters.womenNo)] },
    {
      title: t.filters.marriage,
      options: (['man-woman', 'blessings', 'two-teachings', 'discerning', 'inclusive'] as Marriage[])
        .filter((value) => marriages.value.has(value))
        .map((value) => choice('marriages', value, t.marriage[value])),
    },
  ].filter((group) => group.options.length)
})
const organizations = computed(() => {
  const list = sortedOrganizations(directory.value).filter((organization) => directory.value.totals.byOrganization[organization.slug])
  return list.length > 1 ? list.map((organization) => choice('organizations', organization.slug, organizationName(organization, lang))) : []
})
const more = computed(() => [
  ...(!directory.value.hasTimes ? [] : [flag('withTimes', t.filters.withTimes)]),
  ...(directory.value.items.some((item) => item.english) ? [flag('english', t.filters.inEnglish)] : []),
  flag('saved', t.filters.saved),
])
const total = computed(() => results.value.length)
const totalLabel = computed(() =>
  t.filters.see(total.value ? (directory.value.byDiocese ? t.common.dioceses(total.value) : t.common.churches(total.value)) : ''),
)
const clearable = computed(() => hasFilters(filters.value) && tagsOf(filters.value, directory.value, t, lang).some((tag) => tag.filter))

const clear = () => apply((next) => Object.assign(next, emptyFilters({ place: next.place, region: next.region, text: next.text })))
function finish() {
  emit('close')
  scrollTo({ top: 0 })
}
</script>

<template>
  <div class="fcab">
    <div class="fx">
      <h2 id="sheet-title">{{ t.filters.title }}</h2>
      <button type="button" :aria-label="t.common.close" @click="emit('close')"><DirIcon name="close" /></button>
    </div>
  </div>
  <div class="fc ffil">
    <section v-for="group in groups" :key="group.title">
      <h3>{{ group.title }}</h3>
      <div class="dds">
        <button
          v-for="entry in group.options"
          :key="entry.id"
          type="button"
          class="chip"
          :aria-pressed="entry.on"
          :disabled="!entry.count && !entry.on"
          @click="apply(entry.toggle)"
        >
          {{ entry.label }}
        </button>
      </div>
    </section>
    <section v-if="organizations.length">
      <h3>{{ t.filters.organization }}</h3>
      <ul class="rjs">
        <li v-for="entry in organizations" :key="entry.id">
          <button type="button" :aria-pressed="entry.on" :disabled="!entry.count && !entry.on" @click="apply(entry.toggle)">
            <i><DirIcon name="check" /></i><span>{{ entry.label }}</span
            ><small>{{ entry.count }}</small>
          </button>
        </li>
      </ul>
    </section>
    <section>
      <h3>{{ t.filters.more }}</h3>
      <div class="dds">
        <button
          v-for="entry in more"
          :key="entry.id"
          type="button"
          class="chip"
          :aria-pressed="entry.on"
          :disabled="!entry.count && !entry.on"
          @click="apply(entry.toggle)"
        >
          {{ entry.label }}
        </button>
      </div>
    </section>
  </div>
  <div class="pef">
    <button type="button" class="bt p3" :disabled="!clearable" @click="clear">{{ t.filters.clear }}</button>
    <button type="button" class="bt p1" @click="finish">{{ totalLabel }}</button>
  </div>
</template>
