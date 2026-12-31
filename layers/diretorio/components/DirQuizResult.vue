<script setup lang="ts">
import { answersOf, cityLabel, cityName, organizationName, underReview } from '../lib/directory'
import { distanceKm, distanceLabel } from '../lib/geo'
import { directionsTo } from '../lib/seo'
import { isCompact } from '../lib/motion'
import { CRITERIA, fitCount, newQuiz, questionsFor, recommend, spokesOf, type Mark, type OrganizationResult } from '../lib/quiz'
import { emptyFilters, localWords, placeLabel } from '../lib/search'
import type { Organization } from '../lib/types'

/** Três igrejas para começar, o porquê de cada uma e como as jurisdições se comparam. */
const { t, lang, directory, load, quiz, link, searchLink, goSearch, openSheet, openItem, openOrganization, itemLink, origin } = useDirectory()
const share = useShare()

const loading = ref(true)
const failed = ref(false)
const compact = ref(false)
const showMap = useState('directory-show-map', () => false)
const heading = useTemplateRef<HTMLElement>('heading')
async function start() {
  failed.value = false
  try {
    await load()
    loading.value = false
    void nextTick(() => heading.value?.focus({ preventScroll: true }))
  } catch {
    failed.value = true
  }
}
onMounted(() => {
  compact.value = isCompact()
  void start()
})
const place = computed(() => quiz.value.place ?? null)
watch(place, (value) => (origin.value = value), { immediate: true })
onBeforeUnmount(() => (origin.value = null))

const coverage = computed(() => directory.value.country.coverage)
const result = computed(() => recommend(directory.value, quiz.value))
const suggestions = computed(() => result.value.suggestions)
const where = computed(() => (place.value ? cityName(place.value.name, lang, place.value.region) : ''))
const spokes = computed(() => spokesOf(directory.value, quiz.value, t, directory.value.country.names[lang], (value) => placeLabel(value, lang)))
const offset = computed(() => (coverage.value === 3 ? 0 : 1))
/** Marcou alguma preferência de doutrina ou culto? */
const hasCriteria = computed(() => CRITERIA.some((criterion) => quiz.value.answers[criterion] != null))

const title = computed(() => {
  if (coverage.value === 1) return t.province.result
  if (directory.value.byDiocese) return where.value ? t.result.dioceseTitle(where.value) : t.result.dioceseTitleAnywhere
  return where.value && !result.value.far ? t.result.title(where.value, suggestions.value.length) : t.result.titleAnywhere
})
const farNote = computed(() => {
  const first = suggestions.value[0]
  if (!result.value.far || !first) return ''
  return directory.value.byDiocese
    ? t.result.dioceseFar
    : localWords(t.result.far(where.value, distanceLabel(first.distance ?? 0, lang, directory.value.country.miles)), directory.value, lang)
})
const intro = computed(() => (directory.value.byDiocese ? t.result.dioceseText : coverage.value === 1 ? t.province.text : t.result.text))
/** Onde só há dioceses, antes delas vem a jurisdição que mais combina. */
const bestPath = computed(() => {
  if (coverage.value === 3 || !hasCriteria.value || result.value.organizations.length < 2) return undefined
  const best = result.value.organizations.find((entry) => !entry.unknown && !entry.vetoed && entry.marks.ordination !== 0 && entry.marks.marriage !== 0)
  return best && directory.value.organizations.get(best.slug)
})
/** Primeiro o que a pessoa precisa e não sabemos; depois o que a própria igreja ainda não respondeu. */
const questions = computed(() => {
  const first = suggestions.value[0]
  const answers = first && answersOf(first.item, directory.value)
  const wanted = quiz.value.answers.needs
  const needs = first?.needs.length
    ? first.needs.filter(({ has }) => has === null).map(({ id }) => id)
    : coverage.value < 3 && Array.isArray(wanted)
      ? wanted
      : []
  const criteria = CRITERIA.filter((criterion) => quiz.value.answers[criterion] != null && answers?.[criterion]?.level !== 'church')
  const ids = [...needs, ...criteria]
  return (ids.length ? ids : ['worship', 'emphasis']).slice(0, 4)
})
const questionLabel = (id: string) => {
  const all = questionsFor(directory.value, t)
  return all.find((question) => question.id === id)?.label ?? all.flatMap((question) => question.options ?? []).find((option) => option.value === id)?.label
}

/* ---------- jurisdições ---------- */

const MARK_WORDS: Array<[Mark, number]> = [
  [2, 0],
  [1, 1],
  [0, 2],
  [null, 3],
]
function summaryOf({ marks, vetoed, unknown }: OrganizationResult): string {
  if (vetoed) return t.result.vetoed
  if (unknown) return t.result.marks[3]!
  return MARK_WORDS.map(([mark, word]) => ({ word: t.result.marks[word], count: Object.values(marks).filter((value) => value === mark).length }))
    .filter((entry) => entry.count)
    .map((entry) => `${entry.word}: ${entry.count}`)
    .join(' · ')
}
const organizations = computed(() =>
  result.value.organizations.flatMap((entry) => {
    const organization = directory.value.organizations.get(entry.slug)
    if (!organization) return []
    const items = directory.value.items.filter((item) => item.organization === entry.slug && !item.anywhere && !item.closed)
    const nearest = place.value && items.length ? Math.min(...items.map((item) => distanceKm(item, place.value!))) : null
    return [
      {
        entry,
        organization,
        count: items.length,
        distance: nearest == null ? '' : distanceLabel(nearest, lang, directory.value.country.miles),
        summary: summaryOf(entry),
      },
    ]
  }),
)
const countLabel = (count: number) => (directory.value.byDiocese ? t.common.dioceses(count) : t.common.churches(count))
const churchesOf = (organization: Organization) => searchLink(emptyFilters({ organizations: [organization.slug], place: place.value }))

/* ---------- ações ---------- */

function edit(index: number) {
  const step = index - offset.value
  if (step < 0) return openSheet({ kind: 'countries' })
  Object.assign(quiz.value, { step, done: false })
  scrollTo({ top: 0 })
}
function restart() {
  quiz.value = newQuiz()
  scrollTo({ top: 0 })
}
function seeOnMap() {
  showMap.value = true
  goSearch(emptyFilters({ place: place.value }), place.value ? placeLabel(place.value, lang) : '')
}
const shareResult = () =>
  share(
    t.result.shareTitle,
    [
      t.result.shareTitle,
      ...suggestions.value.map(({ item }, index) => `${index + 1}. ${item.name}${item.city ? `, ${cityLabel(item, directory.value, '')}` : ''}`),
    ],
    link({ view: 'quiz' }),
  )
const hasMarks = (marks: OrganizationResult['marks']) => Object.keys(marks).length > 0
const fitOf = (marks: OrganizationResult['marks']) => fitCount({ marks })
</script>

<template>
  <div class="qz rh">
    <div class="in">
      <div class="cab">
        <div class="rosa">
          <DirRose v-if="compact" :spokes="spokes" interactive :change-word="t.quiz.change" @select="edit" />
          <DirDial v-else :spokes="spokes" interactive :change-word="t.quiz.change" @select="edit" />
        </div>
      </div>
      <div class="qe">
        <h1 ref="heading" tabindex="-1">{{ loading ? t.home.quizResult : title }}</h1>
        <p v-if="!loading && farNote">
          <strong>{{ farNote }}</strong>
        </p>
        <p v-if="!loading && result.allVetoed">
          <strong>{{ localWords(t.result.allVetoed, directory, lang) }}</strong>
        </p>
        <div class="rps">
          <p>{{ t.result.tapToChange }}</p>
          <div class="fil">
            <button
              v-for="(spoke, index) in spokes.slice(offset)"
              :key="spoke.id"
              type="button"
              class="chip"
              :aria-label="`${spoke.label}: ${spoke.answer}. ${t.quiz.change}`"
              @click="edit(index + offset)"
            >
              <small>{{ spoke.label }}</small><span>{{ spoke.answer }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div v-if="failed" class="in rcs">
    <p>{{ t.common.loadFailed }}</p>
    <div class="ac">
      <button type="button" class="bt p1" @click="start">{{ t.common.tryAgain }}</button>
    </div>
  </div>
  <div v-else-if="loading" class="in rcs">
    <p class="esp1"><DirSearching />{{ t.common.loading }}</p>
  </div>
  <template v-else>
    <div class="in rcs">
      <DirProvince v-if="coverage === 1" bare />
      <a v-if="bestPath" class="cam" :href="link({ view: 'organization', slug: bestPath.slug })" @click="openOrganization(bestPath.slug, $event)">
        <span>{{ t.result.bestPath }}</span><strong>{{ organizationName(bestPath, lang) }}</strong
        ><span>{{ bestPath.descriptions?.[lang] }}</span>
      </a>
      <div class="tres">
        <article
          v-for="({ item, distance, evaluation, needs }, index) in suggestions"
          :key="item.key"
          class="rc ig"
          :class="{ pri: !index }"
          :style="{ '--k': index }"
        >
          <div class="rch">
            <DirMatch v-if="hasMarks(evaluation.marks)" :marks="evaluation.marks" />
            <div>
              <p class="sel">{{ index ? t.result.also : t.result.first }}</p>
              <h3>{{ item.name }}</h3>
            </div>
          </div>
          <p class="dt">
            <template v-if="item.anywhere && item.kind === 'diocese'">{{ t.diocese.anywhere }}</template><template v-else
              ><template v-if="distance != null && !item.anywhere"><DirNeedle :from="place" :to="item" :distance="distance" /> · </template
              >{{ cityLabel(item, directory, t.church.cityUnknown) }}</template
            >
          </p>
          <p class="dt">{{ organizationName(directory.organizations.get(item.organization), lang) }}</p>
          <DirScheduleLine v-if="item.kind === 'church' && (directory.hasTimes || item.services.length)" :item="item" />
          <details v-if="hasMarks(evaluation.marks)" class="pq">
            <summary>{{ t.result.fits(...fitOf(evaluation.marks)) }}<DirIcon name="down" /></summary>
            <DirMarks :marks="evaluation.marks" :answers="answersOf(item, directory)" :needs="needs" />
            <DirReportButton :target="{ field: 'quiz', item }" />
          </details>
          <p v-if="item.diocese?.profile" class="nota">{{ item.diocese.profile[lang] }}</p>
          <div class="ac">
            <a
              v-if="item.kind === 'church' && (!item.anywhere || item.church?.address)"
              class="bt p3"
              target="_blank"
              rel="noopener"
              :href="directionsTo(item, directory.country.names[lang])"
              ><DirIcon name="route" />{{ t.church.directions }}</a
            >
            <a class="bt" :class="index ? 'p3' : 'p1'" :href="itemLink(item)" @click="openItem(item, $event)">{{
              item.kind === 'diocese' ? t.result.viewDiocese : t.result.view
            }}</a>
          </div>
          <DirHeart :item="item" />
        </article>
      </div>
      <p class="mut">{{ intro }}</p>
      <div class="ac">
        <button v-if="coverage > 1" type="button" class="bt p2" @click="seeOnMap"><DirIcon name="map" />{{ t.result.seeOnMap }}</button>
        <button type="button" class="bt p3" @click="shareResult"><DirIcon name="share" />{{ t.result.share }}</button>
        <button type="button" class="bt p3" @click="restart">{{ t.quiz.restart }}</button>
      </div>
      <DirOrdo :organization="suggestions[0]?.item.organization" medium="quiz" :title="result.far || coverage === 1 ? t.ordo.farAway : t.ordo.afterQuiz" />
    </div>

    <section class="band">
      <div class="in">
        <h2>{{ t.result.organizationsTitle }}</h2>
        <p v-if="!hasCriteria" style="margin-top: 10px">{{ t.result.noCriteria }}</p>
        <template v-else>
          <div class="rj">
            <details v-for="{ entry, organization, count, distance, summary } in organizations" :key="entry.slug">
              <summary>
                <DirMatch :marks="entry.marks" />
                <span
                  ><strong>{{ organizationName(organization, lang) }}</strong
                  ><span class="mut peq">{{ [summary, distance].filter(Boolean).join(' · ') }}</span></span
                >
                <DirIcon name="down" />
              </summary>
              <div class="corpo">
                <DirMarks :marks="entry.marks" :answers="organization.answers" />
                <p>{{ organization.descriptions?.[lang] }}</p>
                <div class="ac">
                  <a class="lk" :href="link({ view: 'organization', slug: organization.slug })" @click="openOrganization(organization.slug, $event)"
                    >{{ t.organizations.understand }} <DirIcon name="arrow"
                  /></a>
                  <NuxtLink v-if="count" class="lk" :to="churchesOf(organization)" :prefetch="false">{{ countLabel(count) }} <DirIcon name="arrow" /></NuxtLink>
                </div>
              </div>
            </details>
          </div>
          <p v-if="organizations.some(({ organization }) => underReview(organization.answers))" class="nota" style="margin-top: 16px">
            {{ t.organizations.draft }}
          </p>
          <p class="mut peq" style="margin-top: 16px">{{ t.organizations.disclaimer }}</p>
          <DirDataNotice />
        </template>
      </div>
    </section>
    <section class="band soft">
      <div class="in">
        <h2>{{ t.result.askTitle }}</h2>
        <ul class="cinco">
          <li v-for="id in questions" :key="id">
            <h3>{{ questionLabel(id) }}</h3>
            <p>{{ t.result.ask[id as keyof typeof t.result.ask] }}</p>
          </li>
        </ul>
        <h2 class="sep">{{ t.result.tipsTitle }}</h2>
        <div class="faq">
          <DirQuestion v-for="[who, tip] in t.result.tips" :key="who" :question="who">{{ tip }}</DirQuestion>
        </div>
      </div>
    </section>
  </template>
</template>
