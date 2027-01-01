<script setup lang="ts">
import { worldTotal } from '../lib/abroad'
import { aboutOrganization } from '../lib/about'
import { cityName, organizationName, regionName } from '../lib/directory'
import { bookFor, bookName, officeAt, officeUrl } from '../lib/ordo'
import { emptyFilters, regionWord } from '../lib/search'
import type { Organization } from '../lib/types'

/** Entender uma jurisdição: na folha ou, com a lista das igrejas dela, na página própria. */
const props = defineProps<{ organization: Organization; page?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, page: current, directory, now, link, searchLink, itemLink, openItem } = useDirectory()

const name = computed(() => organizationName(props.organization, lang))
const count = computed(() => directory.value.totals.byOrganization[props.organization.slug] ?? 0)
const countLabel = computed(() => (directory.value.byDiocese ? t.common.dioceses(count.value) : t.common.churches(count.value)))
/** Com igrejas também em outros países, o título diz de qual são estas. */
const countryLabel = computed(() => (current.value.presence?.length ? `${directory.value.country.names[lang]} (${count.value.toLocaleString(lang)})` : countLabel.value))
const world = computed(() => (props.page ? worldTotal(current.value.presence ?? [], directory.value.country.code, count.value) : null))
const outside = computed(() => props.organization.finder ?? props.organization.website)
const book = computed(() => {
  const found = bookFor(directory.value, props.organization.slug)
  if (found?.fit !== 0) return null
  const office = officeAt(now.value ? new Date(now.value).getUTCHours() : 9, found.book)
  return {
    name: bookName(found.book, lang),
    language: t.ordo.languages[found.book.language],
    url: officeUrl(found.book, office, lang, 'jurisdicao', directory.value.country.code),
  }
})

/** Igrejas por estado, com link de verdade: é por aqui que o Google chega em todas. */
const groups = computed(() => {
  if (!props.page || current.value.regionCounts) return []
  const byRegion = new Map<string, typeof directory.value.items>()
  for (const item of directory.value.items.filter((entry) => entry.organization === props.organization.slug)) {
    const region = item.region ? regionName(directory.value, item.region, lang) : ''
    byRegion.set(region, [...(byRegion.get(region) ?? []), item])
  }
  return [...byRegion]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([region, items]) => ({ region, items: items.sort((a, b) => (a.city ?? '').localeCompare(b.city ?? '')) }))
})
/** Milhares de igrejas: a página leva aos estados e às dioceses, que listam cada uma. */
const regionCounts = computed(() =>
  (props.page ? (current.value.regionCounts ?? []) : [])
    .map(([code, total]) => ({ code, total, name: regionName(directory.value, code, lang) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
const about = computed(() => aboutOrganization(props.organization, current.value, directory.value, lang))
const dioceses = computed(() =>
  props.page && !directory.value.byDiocese ? directory.value.payload.dioceses.filter((diocese) => diocese.organization === props.organization.slug) : [],
)
</script>

<template>
  <DirSheetHeader :page="page" @close="emit('close')">
    <template #label
      ><span class="tgs"
        ><i v-if="organization.family">{{ t.families[organization.family] }}</i></span
      ></template
    >
    <template #mark><DirOrganizationLogo :organization="organization" /></template>
    <template #title>{{ name }}</template>
    <p>{{ organization.descriptions?.[lang] }}</p>
  </DirSheetHeader>

  <div class="fc">
    <div class="ac">
      <NuxtLink v-if="count" class="bt p1" :to="searchLink(emptyFilters({ organizations: [organization.slug] }))" :prefetch="false">
        <DirIcon name="pin" />{{ directory.byDiocese ? t.organizations.seeDioceses : t.organizations.seeChurches }} ({{ count.toLocaleString(lang) }})
      </NuxtLink>
      <a v-if="world" class="bt p3" href="#paises"><DirIcon name="world" />{{ t.organizations.worldwide(world.churches, world.countries) }}</a>
      <a v-if="outside" class="bt" :class="count ? 'p3' : 'p1'" :href="outside" target="_blank" rel="noopener">{{
        organization.finder && directory.byDiocese ? t.diocese.findParish : t.common.website
      }}</a>
    </div>

    <DirProfile v-if="!organization.unconfirmed" :organization="organization" />

    <section v-if="book" class="bl">
      <h3>{{ t.ordo.book }}</h3>
      <p>
        {{ book.name }}<template v-if="book.language">, {{ book.language }}</template
        >.
      </p>
      <a class="f" :href="book.url" target="_blank" rel="noopener" @click="trackOrdoClick('jurisdicao', 'web')">{{ t.ordo.prayToday }}</a>
    </section>
    <section v-if="organization.differences" class="bl">
      <h3>{{ t.topics.differences }}</h3>
      <p>{{ organization.differences[lang] }}</p>
    </section>

    <section v-if="dioceses.length" class="bl">
      <h3>{{ t.common.diocesesTitle }}</h3>
      <ul class="dir-lines">
        <li v-for="diocese in dioceses" :key="diocese.slug">
          <a :href="link({ view: 'diocese', slug: diocese.slug })">{{ diocese.names[lang] }}</a><span v-if="diocese.city" class="mut">{{
            ` ${cityName(diocese.city, lang, diocese.region)}`
          }}</span>
        </li>
      </ul>
    </section>

    <section v-if="regionCounts.length" class="bl">
      <h3>{{ regionWord(t.organizations.byRegion, directory, lang) }}</h3>
      <ul class="dir-lines">
        <li v-for="region in regionCounts" :key="region.code">
          <NuxtLink :to="link({ view: 'place', region: region.code })" :prefetch="false">{{ region.name }}</NuxtLink><span class="mut">{{
            ` ${region.total}`
          }}</span>
        </li>
      </ul>
    </section>

    <section v-for="group in groups" :key="group.region" class="bl">
      <h3>
        {{ group.region || countryLabel }}<template v-if="group.region"> ({{ group.items.length }})</template>
      </h3>
      <ul class="dir-lines">
        <li v-for="item in group.items" :key="item.key">
          <a :href="itemLink(item)" @click="openItem(item, $event)">{{ item.name }}</a><span v-if="item.city" class="mut">{{
            ` ${cityName(item.city, lang, item.region)}`
          }}</span>
        </li>
      </ul>
    </section>

    <DirAbroad v-if="!organization.independent && !organization.unconfirmed" :organization="organization" :page="page" />

    <section v-if="page && about.questions.length" class="bl"><DirQuestions :title="t.place.known" :items="about.questions" /></section>

    <p class="mut peq">{{ t.organizations.disclaimer }}</p>
    <DirDataNotice />
  </div>
  <div class="pef">
    <DirReportAction class="bt p3" :target="{ field: 'page', organization }">{{ t.report.title }}</DirReportAction>
  </div>
</template>
