<script setup lang="ts">
import { organizationName, regionName, type Item } from '../lib/directory'
import { distanceKm } from '../lib/geo'
import { breadcrumbs } from '../lib/seo'
import { emptyFilters } from '../lib/search'

/** Igrejas (ou dioceses) de um estado ou de uma cidade, com link para cada uma. */
const { t, lang, page, directory, link, searchLink, openOrganization } = useDirectory()

const place = computed(() => (page.value.route.view === 'place' ? page.value.route : { view: 'place' as const }))
const city = computed(() => page.value.city)
const region = computed(() => (place.value.region ? regionName(directory.value, place.value.region, lang) : ''))
const label = computed(() => (city.value ? [city.value, place.value.region].filter(Boolean).join(', ') : region.value))
const crumbs = computed(() => breadcrumbs(page.value, directory.value, lang))

/** Depois de o país inteiro carregar, a página continua só com as deste lugar. */
const here = computed(() =>
  directory.value.items.filter((item) => (place.value.region ? item.regions.includes(place.value.region) : true) && (!city.value || item.city === city.value)),
)
const around = computed(() => {
  const first = here.value[0]
  if (!city.value || !first) return []
  return directory.value.items
    .filter((item) => !here.value.includes(item) && !item.closed)
    .map((item) => ({ item, distance: distanceKm(first, item) }))
    .filter((entry) => entry.distance <= 100)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 6)
})
const title = computed(() => (directory.value.byDiocese ? t.place.dioceseTitle(label.value) : t.place.title(label.value)))
const summary = computed(() =>
  directory.value.byDiocese ? t.place.dioceseSummary(here.value.length, label.value) : t.place.summary(here.value.length, label.value),
)

const groups = computed(() => {
  if (city.value || directory.value.byDiocese) return [{ city: '', items: here.value }]
  const byCity = new Map<string, Item[]>()
  for (const item of here.value) byCity.set(item.city ?? '', [...(byCity.get(item.city ?? '') ?? []), item])
  return [...byCity]
    .map(([name, items]) => ({ city: name, items }))
    .sort((a, b) => Number(!a.city) - Number(!b.city) || b.items.length - a.items.length || a.city.localeCompare(b.city))
})
const organizations = computed(() => [...new Set(here.value.map((item) => item.organization))].flatMap((slug) => directory.value.organizations.get(slug) ?? []))
const onMap = computed(() => {
  const first = here.value[0]
  return city.value && first
    ? searchLink(emptyFilters({ place: { name: city.value, region: place.value.region ?? '', lat: first.lat, lng: first.lng } }))
    : searchLink(emptyFilters({ region: place.value.region ?? null }))
})
</script>

<template>
  <section class="band">
    <div class="in">
      <DirCrumbs :crumbs="crumbs" />
      <h1>{{ title }}</h1>
      <p style="margin-top: 12px">{{ summary }}</p>
      <div class="ac" style="margin-top: 18px">
        <NuxtLink class="bt p1" :to="onMap" :prefetch="false"><DirIcon name="map" />{{ t.place.onMap }}</NuxtLink>
        <NuxtLink class="bt p3" :to="link({ view: 'quiz' })"><DirIcon name="compass" />{{ t.home.quizTitle }}</NuxtLink>
      </div>
      <div class="res dir-place">
        <template v-for="group in groups" :key="group.city">
          <h2 v-if="groups.length > 1 || group.city" class="gh">
            <NuxtLink v-if="group.city" :to="link({ view: 'place', region: place.region, city: group.city })" :prefetch="false">{{ group.city }}</NuxtLink>
            <template v-else>{{ t.church.cityUnknown }}</template>
            <span>{{ group.items.length }}</span>
          </h2>
          <DirItemCard v-for="item in group.items" :key="item.key" :item="item" :heading="groups.length > 1 || group.city ? 'h3' : 'h2'" />
        </template>
      </div>
    </div>
  </section>
  <section v-if="around.length" class="band soft">
    <div class="in">
      <h2>{{ t.place.around }}</h2>
      <div class="res dir-place"><DirItemCard v-for="{ item, distance } in around" :key="item.key" :item="item" :distance="distance" /></div>
    </div>
  </section>
  <section class="band">
    <div class="in">
      <h2>{{ t.place.organizations }}</h2>
      <ul class="dir-lines">
        <li v-for="organization in organizations" :key="organization.slug">
          <a :href="link({ view: 'organization', slug: organization.slug })" @click="openOrganization(organization.slug, $event)">{{
            organizationName(organization, lang)
          }}</a>
        </li>
      </ul>
      <div class="flt">
        <p>{{ directory.byDiocese ? t.results.missingChurchDiocese(label) : t.results.missingChurch(label) }}</p>
        <NuxtLink class="bt p3" :to="{ path: link({ view: 'add' }), query: city ? { city: label } : {} }"
          ><DirIcon name="plus" />{{ t.results.missingAdd }}</NuxtLink
        >
      </div>
    </div>
  </section>
  <DirNextSteps />
</template>
