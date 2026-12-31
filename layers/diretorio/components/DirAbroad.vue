<script setup lang="ts">
import { worldTotal, type CountryPresence } from '../lib/abroad'
import { byCountryName, cityName } from '../lib/directory'
import { pathFor } from '../lib/routes'
import type { Organization } from '../lib/types'

/** As igrejas da jurisdição nos outros países, todas na mesma página. */
const props = defineProps<{ organization: Organization; page?: boolean }>()
const { t, lang, page: current, directory } = useDirectory()

/** A página do servidor já traz a lista; a folha e a página montada no aparelho pedem a delas. */
const asked = shallowRef<CountryPresence[]>([])
const presence = computed(() => (props.page && current.value.presence) || asked.value)
onMounted(async () => {
  if (!presence.value.length) asked.value = await loadPresence(props.organization.slug).catch(() => [])
})

const others = computed(() => presence.value.filter((country) => country.code !== directory.value.country.code).sort(byCountryName(lang)))
const world = computed(() => worldTotal(presence.value, directory.value.country.code, directory.value.totals.byOrganization[props.organization.slug] ?? 0))
const large = computed(() => others.value.filter((country) => !country.churches))
const small = computed(() => others.value.filter((country) => country.churches))
const sum = (countries: CountryPresence[]) => countries.reduce((all, { total }) => all + total, 0)
/** Poucas igrejas aparecem todas; com muitas, primeiro os países, e cada um abre as suas. */
const open = computed(() => sum(small.value) <= 60)
const label = (country: CountryPresence) => `${country.names[lang]} (${country.total.toLocaleString(lang)})`
</script>

<template>
  <section v-if="world" id="paises" class="bl">
    <h3>{{ t.organizations.abroad }}</h3>
    <p>{{ t.organizations.worldwide(sum(others), others.length) }}.</p>
    <ul v-if="large.length" class="dir-lines">
      <li v-for="country in large" :key="country.code">
        <NuxtLink :to="pathFor({ view: 'organization', slug: organization.slug }, country, lang)" :prefetch="false">{{ label(country) }}</NuxtLink>
      </li>
    </ul>
    <div class="faq">
      <details v-for="country in small" :key="country.code" :open="open">
        <summary>{{ label(country) }}<DirIcon name="down" /></summary>
        <ul class="dir-lines">
          <li v-for="church in country.churches" :key="church.slug">
            <NuxtLink :to="pathFor({ view: 'church', organization: organization.slug, slug: church.slug }, country, lang)" :prefetch="false">{{
              church.name
            }}</NuxtLink
            ><span v-if="church.city" class="mut">{{ ` ${cityName(church.city, lang, church.region)}` }}</span>
          </li>
        </ul>
      </details>
    </div>
  </section>
</template>
