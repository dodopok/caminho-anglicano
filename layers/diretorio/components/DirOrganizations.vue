<script setup lang="ts">
import { answersOf, organizationName, sortedOrganizations, underReview, type Item } from '../lib/directory'
import { countryIn, emptyFilters, type Filters } from '../lib/search'
import type { Marriage, Ordination, Tradition } from '../lib/types'

/** Guia das jurisdições: entender cada uma, filtrar por tradição e comparar até três. */
const { t, lang, directory, load, searchLink, openSheet } = useDirectory()

const MAX_COMPARED = 3
const tradition = ref<Tradition | null>(null)
const compared = ref<string[]>([])

/** "Independente" sem nenhuma igreja no país não tem o que explicar. */
const organizations = computed(() =>
  sortedOrganizations(directory.value).filter(({ slug, independent }) => !independent || directory.value.totals.byOrganization[slug]),
)
const traditions = computed(() => [...new Set(organizations.value.flatMap((organization) => organization.answers.tradition?.value?.flat() ?? []))])
const shown = computed(() =>
  organizations.value.filter((organization) => !tradition.value || organization.answers.tradition?.value?.flat().includes(tradition.value)),
)
const hasDrafts = computed(() => organizations.value.some((organization) => underReview(organization.answers)))
const distinct = computed(() => directory.value.dioceseItems.filter((item) => item.diocese?.profile))
const emphases = t.quiz.questions.find((question) => question.id === 'tradition')?.options ?? []

/** A quarta escolha tira a primeira. */
const toggle = (slug: string, on: boolean) =>
  (compared.value = on ? [...compared.value, slug].slice(-MAX_COMPARED) : compared.value.filter((other) => other !== slug))
const compare = () => void load().then(() => openSheet({ kind: 'compare', slugs: compared.value }))

/* ---------- onde as dioceses mais diferem ---------- */

interface Bar {
  title: string
  parts: Array<{ id: string; tone: number; label: string; count: number; filters: Filters | null }>
}
const ORDINATIONS: Array<Ordination | 'unknown'> = ['all', 'priests', 'deacons', 'men', 'unknown']
const MARRIAGES: Array<Marriage | 'unknown'> = ['man-woman', 'blessings', 'two-teachings', 'discerning', 'inclusive', 'unknown']

function bar<T extends string>(
  title: string,
  order: T[],
  labels: Record<T, string>,
  items: Item[],
  read: (item: Item) => string | undefined,
  filters: (value: T) => Filters | null,
): Bar | null {
  const parts = order
    .map((value, tone) => ({
      id: value,
      tone,
      label: labels[value],
      count: items.filter((item) => (read(item) ?? 'unknown') === value).length,
      filters: filters(value),
    }))
    .filter((part) => part.count)
  return parts.length > 1 ? { title, parts } : null
}
const differences = computed(() => {
  return organizations.value.flatMap((organization) => {
    const items = directory.value.dioceseItems.filter((item) => item.organization === organization.slug)
    const base = { organizations: [organization.slug] }
    const bars = [
      bar(
        t.organizations.dioceseOrdination,
        ORDINATIONS,
        t.ordination,
        items,
        (item) => answersOf(item, directory.value).ordination?.value,
        (value) => (value === 'unknown' ? null : emptyFilters({ ...base, women: value === 'all' || value === 'priests' ? 'yes' : 'no' })),
      ),
      bar(
        t.organizations.dioceseMarriage,
        MARRIAGES,
        t.marriage,
        items,
        (item) => answersOf(item, directory.value).marriage?.value,
        (value) => (value === 'unknown' ? null : emptyFilters({ ...base, marriages: [value] })),
      ),
    ].filter((entry): entry is Bar => entry !== null)
    return bars.length ? [{ slug: organization.slug, name: organizationName(organization, lang), bars }] : []
  })
})
// A página traz as dioceses sem as respostas herdadas; com o país inteiro, as barras se completam.
onMounted(() => directory.value.dioceseItems.length && directory.value.partial && load().catch(() => null))
</script>

<template>
  <DirProvince v-if="directory.country.coverage === 1" page />
  <template v-else>
    <section class="band gui">
      <div class="in">
        <h1>{{ t.organizations.title(countryIn(directory, lang)) }}</h1>
        <p style="margin-top: 12px">{{ t.organizations.text }}</p>
        <p v-if="hasDrafts" class="nota">{{ t.organizations.draft }}</p>
        <div v-if="traditions.length" class="fil" role="group" :aria-label="t.filters.tradition">
          <button type="button" class="chip" :aria-pressed="!tradition" @click="tradition = null">{{ t.organizations.all }}</button>
          <button v-for="value in traditions" :key="value" type="button" class="chip" :aria-pressed="tradition === value" @click="tradition = value">
            {{ t.traditions[value] }}
          </button>
        </div>
        <div class="cjs">
          <DirOrganizationCard
            v-for="organization in shown"
            :key="organization.slug"
            :organization="organization"
            :comparable="!organization.independent"
            :model-value="compared.includes(organization.slug)"
            @update:model-value="toggle(organization.slug, $event)"
          />
          <p v-if="!shown.length">{{ t.organizations.none }}</p>
        </div>
        <div class="oq">
          <DirQuestion v-for="[question, answer] in t.organizations.questions" :key="question" :question="question">{{ answer }}</DirQuestion>
        </div>
      </div>
    </section>

    <section v-if="differences.length" class="band soft">
      <div class="in">
        <h2>{{ t.organizations.dioceseDifferences }}</h2>
        <div v-for="entry in differences" :key="entry.slug" class="dvs">
          <h3>{{ entry.name }}</h3>
          <div>
            <div v-for="{ title, parts } in entry.bars" :key="title" class="dv">
              <h4>{{ title }}</h4>
              <div class="barra" aria-hidden="true"><span v-for="part in parts" :key="part.id" :class="`q${part.tone}`" :style="{ flex: part.count }" /></div>
              <ul>
                <li v-for="part in parts" :key="part.id">
                  <NuxtLink v-if="part.filters" :to="searchLink(part.filters)" :prefetch="false"
                    ><i :class="`q${part.tone}`" /><span>{{ part.label }}</span
                    ><b>{{ part.count }}</b></NuxtLink
                  >
                  <span v-else class="dir-still"
                    ><i :class="`q${part.tone}`" /><span>{{ part.label }}</span
                    ><b>{{ part.count }}</b></span
                  >
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="distinct.length" id="dioceses" class="band">
      <div class="in">
        <h2>{{ t.organizations.dioceseProfiles }}</h2>
        <DirDioceseList :items="distinct" />
      </div>
    </section>

    <section class="band">
      <div class="in">
        <h2>{{ t.organizations.traditionsTitle }}</h2>
        <ul class="cinco">
          <li v-for="option in emphases" :key="option.value">
            <h3>{{ option.label }}</h3>
            <p>{{ option.hint }}.</p>
          </li>
        </ul>
        <p class="mut peq" style="margin-top: 24px">{{ t.organizations.disclaimer }}</p>
        <DirDataNotice />
      </div>
    </section>

    <div v-if="compared.length" class="tray">
      <button type="button" class="bt p1" :disabled="compared.length < 2" @click="compare">
        {{ compared.length < 2 ? t.organizations.compareOneMore : t.organizations.compareCount(compared.length) }}
      </button>
      <button type="button" class="lk" @click="compared = []">{{ t.organizations.clear }}</button>
    </div>
  </template>
</template>
