<script setup lang="ts">
import { cityName, sortedOrganizations } from '../lib/directory'
import { entryLanguage } from '../lib/entry'
import { LANGUAGE } from '../lib/languages'
import { pathFor } from '../lib/routes'
import { prefersStill } from '../lib/motion'
import { homeFaq, homeSummary } from '../lib/seo'
import { countryIn, emptyFilters, regionWord, understand } from '../lib/search'
import type { CountrySummary, Lang } from '../lib/types'

/** Início: achar uma igreja, responder ao quiz, entender as jurisdições e cadastrar. */
const { t, lang, page, directory, cities, link, loadCities, goSearch, goCountry, warmCountry, openSheet, report, itemLink, openItem } = useDirectory()

const country = computed(() => directory.value.country)
const searchable = computed(() => country.value.coverage > 1)
const examples = computed(() => (country.value.code === 'BR' ? t.home.examples : (country.value.examples?.[lang] ?? country.value.cities?.slice(0, 4) ?? [])))
/** O resumo em três partes: a do meio, "10 jurisdições", desce até elas. */
const summary = computed(() => {
  const { text, organizations: phrase } = homeSummary(directory.value, lang)
  const at = searchable.value ? text.indexOf(phrase) : -1
  return at < 0 ? [text] : [text.slice(0, at), phrase, text.slice(at + phrase.length)]
})
function showOrganizations() {
  const strip = document.getElementById('jurisdicoes')
  strip?.focus({ preventScroll: true })
  strip?.scrollIntoView({ block: 'start', behavior: prefersStill() ? 'auto' : 'smooth' })
}
const faq = computed(() => homeFaq(directory.value, lang))
const organizations = computed(() => sortedOrganizations(directory.value).filter((organization) => !organization.independent))
const regions = computed(() =>
  directory.value.regions
    .map((region) => ({ code: region.code, name: region.names[lang], count: directory.value.totals.regions[region.code] ?? 0 }))
    .filter((region) => region.count)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
)
const mapTitle = computed(() => {
  if (!searchable.value) return country.value.names[lang]
  if (!regions.value.length) return `${directory.value.byDiocese ? t.common.diocesesTitle : t.search.churches} ${countryIn(directory.value, lang)}`
  return regionWord(directory.value.byDiocese ? t.home.dioceseRegions : t.home.regions, directory.value, lang)
})
/** Dioceses com algo que as distingue das outras. */
const distinct = computed(() => directory.value.dioceseItems.filter((item) => item.diocese?.profile))
/** Só linhas completas: são três por linha na tela larga. */
const shownDioceses = computed(() => distinct.value.slice(0, distinct.value.length < 6 ? 3 : 6))
const allRegions = ref(false)
/** País pequeno, sem regiões no mapa: as próprias igrejas entram na lista, por cidade. Em Singapura, a cidade é uma só, e vale o bairro. */
const churches = computed(() => {
  if (regions.value.length || country.value.coverage !== 3) return []
  const open = directory.value.items.filter((item) => item.kind === 'church' && !item.closed)
  const oneCity = open.length > 1 && open.every((item) => item.city === open[0]!.city)
  return open
    .map((item) => ({ item, where: oneCity ? (item.area ?? '') : item.city ? cityName(item.city, lang, item.region) : '' }))
    .sort((a, b) => Number(!a.where) - Number(!b.where) || a.where.localeCompare(b.where, lang) || a.item.name.localeCompare(b.item.name, lang))
})

const near = useNearMe()

async function tryExample(example: string) {
  await loadCities()
  goSearch(understand(example, { directory: directory.value, cities: cities.value, lang }), example)
}

/** O aparelho está em outro país: oferece trocar, sem trocar sozinho. */
const suggested = shallowRef<CountrySummary | null>(null)
onMounted(async () => {
  const code = deviceStorage.read<string | null>('country', null) ?? countryFromTimezone(lang)
  if (code === country.value.code) return
  suggested.value = (await loadCountries().catch(() => [])).find((entry) => entry.code === code) ?? null
})
/** O navegador prefere outra língua do site, e a pessoa ainda não escolheu nenhuma. */
const languageLink = useLanguageLink()
const other = ref<Lang | null>(null)
onMounted(() => {
  const preferred = entryLanguage(undefined, navigator.languages.join(','))
  // Quem usa o navegador em outra língua ainda (francês, alemão) já está bem onde está.
  if (preferred !== lang && !deviceStorage.read('lang', null) && navigator.languages.some((tag) => tag.toLowerCase().startsWith(preferred)))
    other.value = preferred
})
const countryHome = (entry: CountrySummary) => pathFor({ view: 'home' }, entry, lang)
const othersCount = (entry: CountrySummary) =>
  entry.coverage === 3 ? t.common.churches(entry.churches ?? 0) : entry.coverage === 2 ? t.common.dioceses(entry.dioceses ?? 0) : ''
</script>

<template>
  <section class="hero">
    <div class="in">
      <div class="tx">
        <h1>{{ t.home.title }}</h1>
        <p v-if="suggested" class="dir-country">
          {{ t.country.elsewhere }}
          <button type="button" class="lk" @pointerdown="warmCountry(suggested)" @click="goCountry(suggested)">
            <DirIcon name="world" />{{ t.country.switchTo(suggested.names[lang]) }}
          </button>
        </p>
        <p v-if="other" class="dir-country">
          <NuxtLink class="lk" :to="languageLink(other)" :lang="other" :hreflang="other" @click="rememberLanguage(other)">{{
            LANGUAGE[other].invitation
          }}</NuxtLink>
        </p>
        <div class="bsc">
          <button
            type="button"
            class="onde"
            :aria-label="`${t.country.searchingIn} ${country.names[lang]}. ${t.country.change}`"
            @click="openSheet({ kind: 'countries' })"
          >
            <DirIcon name="world" /><strong>{{ country.names[lang] }}</strong
            ><span>{{ t.country.change }}</span>
          </button>
          <DirSearchBox v-if="searchable" />
        </div>
        <template v-if="searchable">
          <div class="ex">
            <button type="button" class="per" @click="near.start()"><DirIcon name="target" />{{ t.search.nearMe }}</button>
            <button v-for="example in examples" :key="example" type="button" @click="tryExample(example)">{{ example }}</button>
          </div>
          <DirNearMe :status="near.status.value" @choose="goSearch(emptyFilters({ place: $event }))" />
        </template>
      </div>
      <DirQuizCard />
      <div class="dois">
        <NuxtLink class="bt p3" :to="link({ view: 'add' })"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
        <DirReportAction class="bt p3">{{ t.report.title }}</DirReportAction>
      </div>
    </div>
  </section>

  <DirProvince v-if="!searchable" />

  <section class="band mpa" :class="{ so: !regions.length || !searchable }">
    <div class="in">
      <div class="mt1">
        <h2>{{ mapTitle }}</h2>
        <p class="mut">
          {{ summary[0] }}<a v-if="summary[1]" class="dsc" href="#jurisdicoes" @click.prevent="showOrganizations">{{ summary[1] }}</a
          >{{ summary[2] }}
        </p>
      </div>
      <DirHomeMap />
      <div v-if="searchable && regions.length" class="mt2">
        <ul class="ests" :class="{ cur: regions.length > 6 && !allRegions }">
          <li v-for="region in regions" :key="region.code">
            <!-- O endereço é a página do estado; o toque abre o mapa voando até ele. -->
            <NuxtLink
              :to="link({ view: 'place', region: region.code })"
              :prefetch="false"
              @click.capture.exact.prevent="goSearch(emptyFilters({ region: region.code }))"
              >{{ region.name }} <span>{{ region.count }}</span></NuxtLink
            >
          </li>
        </ul>
        <!-- Na tela larga cabem 16: até aí não há o que mostrar a mais. -->
        <button v-if="regions.length > 6 && !allRegions" type="button" class="bt p3 mt" :class="{ cabe: regions.length <= 16 }" @click="allRegions = true">
          {{ t.home.showAll }} ({{ regions.length }})
        </button>
      </div>
      <div v-else-if="churches.length" class="mt2">
        <ul class="ests igs" :class="{ cur: churches.length > 6 && !allRegions }">
          <li v-for="{ item, where } in churches" :key="item.key">
            <a :href="itemLink(item)" @click="openItem(item, $event)"
              >{{ item.name }} <span v-if="where">{{ where }}</span></a
            >
          </li>
        </ul>
        <button v-if="churches.length > 6 && !allRegions" type="button" class="bt p3 mt" :class="{ cabe: churches.length <= 16 }" @click="allRegions = true">
          {{ t.home.showAll }} ({{ churches.length }})
        </button>
      </div>
    </div>
  </section>

  <section v-if="distinct.length" class="band ag">
    <div class="in">
      <h2>{{ t.organizations.dioceseProfiles }}</h2>
      <DirDioceseList :items="shownDioceses" />
      <NuxtLink v-if="distinct.length > shownDioceses.length" class="lk" :to="`${link({ view: 'organizations' })}#dioceses`">{{ t.home.allDioceses }}</NuxtLink>
    </div>
  </section>

  <DirOrganizationStrip v-if="searchable" id="jurisdicoes" tabindex="-1" :organizations="organizations" />

  <DirOrdoShelf />

  <section class="band cadb">
    <div class="in">
      <div>
        <h2>{{ t.home.addTitle }}</h2>
        <p>{{ t.home.addText }}</p>
      </div>
      <div class="ac">
        <NuxtLink class="bt p2" :to="link({ view: 'add' })"><DirIcon name="plus" />{{ t.home.addButton }}</NuxtLink>
        <button type="button" class="bt vz2" @click="report = 'find'"><DirIcon name="flag" />{{ t.report.title }}</button>
      </div>
    </div>
  </section>

  <section class="band">
    <div class="in">
      <h2>{{ t.home.elsewhereTitle }}</h2>
      <p class="mut" style="margin-top: 6px">{{ t.home.elsewhereText }}</p>
      <ul class="pss pz">
        <li v-for="entry in page.elsewhere ?? []" :key="entry.code">
          <NuxtLink :to="countryHome(entry)" @click="rememberCountry(entry.code)"
            ><b>{{ entry.names[lang] }}</b
            ><small>{{ othersCount(entry) }}</small></NuxtLink
          >
        </li>
      </ul>
      <button type="button" class="bt p3 tdp" @click="openSheet({ kind: 'countries' })"><DirIcon name="world" />{{ t.home.allCountries }}</button>
    </div>
  </section>

  <section class="band soft">
    <div class="in">
      <DirFaq :groups="faq" />
    </div>
  </section>
</template>
