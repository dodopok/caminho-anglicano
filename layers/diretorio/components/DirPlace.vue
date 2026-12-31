<script setup lang="ts">
import { aboutPlace, boroughWords, churchesKind, itemsIn, placeIn, placeName } from '../lib/about'
import { cityName, organizationName, type Item } from '../lib/directory'
import { distanceKm } from '../lib/geo'
import { mainOrganization } from '../lib/ordo'
import { breadcrumbs } from '../lib/seo'
import { emptyFilters } from '../lib/search'

/** Igrejas (ou dioceses) de um estado ou de uma cidade, com link para cada uma. */
const { t, lang, page, directory, link, searchLink, openOrganization } = useDirectory()

const place = computed(() => (page.value.route.view === 'place' ? page.value.route : { view: 'place' as const }))
const city = computed(() => page.value.city)
const at = computed(() => ({ region: place.value.region, city: city.value }))
const named = (name = '') => cityName(name, lang, place.value.region)
const label = computed(() => placeName(at.value, directory.value, lang))
const crumbs = computed(() => breadcrumbs(page.value, directory.value, lang))

/** Depois de o país inteiro carregar, a página continua só com as deste lugar. */
const here = computed(() => itemsIn(at.value, directory.value))
const around = computed(() => {
  const first = here.value[0]
  if (!city.value || !first || first.anywhere) return []
  return directory.value.items
    .filter((item) => !here.value.includes(item) && !item.closed && !item.anywhere)
    .map((item) => ({ item, distance: distanceKm(first, item) }))
    .filter((entry) => entry.distance <= 100)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 6)
})
const title = computed(() => {
  const where = placeIn(at.value, directory.value, lang)
  return directory.value.byDiocese ? t.place.dioceseTitle(where) : `${churchesKind(here.value, directory.value, lang)} ${where}`
})
const about = computed(() => aboutPlace(at.value, directory.value, lang))

/** De nenhuma delas sabemos o endereço: vêm depois das outras, e não há o que ver no mapa. */
const unplaced = (items: Item[]) => items.every((item) => item.kind === 'church' && item.anywhere)
const groups = computed(() => {
  if (city.value || directory.value.byDiocese) return [{ city: '', items: here.value }]
  const byCity = new Map<string, Item[]>()
  for (const item of here.value) byCity.set(item.city ?? '', [...(byCity.get(item.city ?? '') ?? []), item])
  return [...byCity]
    .map(([name, items]) => ({ city: name, items: items.sort((a, b) => Number(a.anywhere) - Number(b.anywhere)) }))
    .sort(
      (a, b) =>
        Number(!a.city) - Number(!b.city) ||
        Number(unplaced(a.items)) - Number(unplaced(b.items)) ||
        b.items.length - a.items.length ||
        a.city.localeCompare(b.city),
    )
})

/** Estado grande (o Texas tem 538 igrejas): primeiro as cidades, depois umas poucas igrejas das maiores. O resto está na página de cada cidade. */
const CITIES_SHOWN = 15
const CHURCHES_SHOWN = 5
const long = computed(() => here.value.length > 60 && groups.value.length > CITIES_SHOWN)
const cities = computed(() => (long.value ? groups.value.filter((group) => group.city) : []))
const shown = computed(() => (long.value ? groups.value.filter((group, index) => index < CITIES_SHOWN || !group.city) : groups.value))
const itemsShown = (group: { city: string; items: Item[] }) =>
  // Mostrar 5 de 6 não poupa nada: só corta quando sobram pelo menos duas.
  long.value && group.city && group.items.length > CHURCHES_SHOWN + 1 ? group.items.slice(0, CHURCHES_SHOWN) : group.items
const allCities = ref(false)
const cityLink = (name: string) => link({ view: 'place', region: place.value.region, city: name })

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
      <p style="margin-top: 12px">{{ about.lead }}</p>
      <div class="ac" style="margin-top: 18px">
        <NuxtLink v-if="!unplaced(here)" class="bt p1" :to="onMap" :prefetch="false"><DirIcon name="map" />{{ t.place.onMap }}</NuxtLink>
        <NuxtLink class="bt p3" :to="link({ view: 'quiz' })"><DirIcon name="compass" />{{ t.home.quizTitle }}</NuxtLink>
      </div>
      <div v-if="cities.length" class="dir-cities">
        <h2>{{ boroughWords(t.place.cities, at, directory) }}</h2>
        <ul class="ests" :class="{ cur: !allCities }">
          <li v-for="group in cities" :key="group.city">
            <NuxtLink :to="cityLink(group.city)" :prefetch="false"
              >{{ named(group.city) }} <span>{{ group.items.length }}</span></NuxtLink
            >
          </li>
        </ul>
        <button v-if="!allCities" type="button" class="bt p3 mt" @click="allCities = true">
          {{ boroughWords(t.place.allCities(cities.length), at, directory) }}
        </button>
        <h2>{{ boroughWords(t.place.churchesInRegion, at, directory) }}</h2>
      </div>
      <div class="res dir-place">
        <template v-for="group in shown" :key="group.city">
          <component :is="long ? 'h3' : 'h2'" v-if="groups.length > 1 || group.city" class="gh">
            <NuxtLink v-if="group.city" :to="cityLink(group.city)" :prefetch="false">{{ named(group.city) }}</NuxtLink>
            <template v-else>{{ t.church.cityUnknown }}</template>
            <span>{{ group.items.length }}</span>
          </component>
          <DirItemCard v-for="item in itemsShown(group)" :key="item.key" :item="item" :heading="long ? 'h4' : groups.length > 1 || group.city ? 'h3' : 'h2'" />
          <NuxtLink v-if="itemsShown(group).length < group.items.length" class="bt p3 dir-more" :to="cityLink(group.city)" :prefetch="false">
            {{ t.place.allInCity(group.items.length, named(group.city)) }}
          </NuxtLink>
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
  <section v-if="about.questions.length" class="band soft">
    <div class="in"><DirQuestions :title="t.place.questions(label)" :items="about.questions" /></div>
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
      <DirOrdo :organization="mainOrganization(here)" :medium="city ? 'pagina-cidade' : 'pagina-estado'" short :title="t.ordo.titles[1]" />
    </div>
  </section>
  <DirNextSteps />
</template>
