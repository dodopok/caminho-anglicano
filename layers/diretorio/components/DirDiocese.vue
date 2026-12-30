<script setup lang="ts">
import { aboutDiocese } from '../lib/about'
import { cityLabel, cityName, dioceseFullName, organizationName, organizationShort, regionName, type Item } from '../lib/directory'
import { distanceLabel } from '../lib/geo'
import type { ReportTarget } from '../lib/report'

const props = defineProps<{ item: Item; page?: boolean; distance?: number | null }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, link, openOrganization, itemLink, openItem } = useDirectory()
const share = useShare()

const diocese = computed(() => props.item.diocese!)
const organization = computed(() => directory.value.organizations.get(props.item.organization))
const see = computed(() => (props.item.city ? cityLabel(props.item, directory.value, '') : ''))
const territory = computed(() =>
  props.item.anywhere && !props.item.regions.length ? t.diocese.anywhere : props.item.regions.map((code) => regionName(directory.value, code, lang)).join(', '),
)
const parishes = computed(() => organization.value?.finder ?? diocese.value.website ?? organization.value?.website)
/** Igrejas dela, onde temos as igrejas: na página, uma por uma; na folha, o caminho até a página. */
const churches = computed(() =>
  directory.value.byDiocese
    ? []
    : directory.value.items
        .filter((entry) => entry.church?.diocese === diocese.value.slug)
        .sort((a, b) => (a.city ?? '').localeCompare(b.city ?? '') || a.name.localeCompare(b.name)),
)
const name = computed(() => dioceseFullName(props.item.name, lang))
const about = computed(() => aboutDiocese(props.item, directory.value, lang))
const target = computed<ReportTarget>(() => ({ field: 'page', item: props.item }))
</script>

<template>
  <DirSheetHeader :page="page" @close="emit('close')">
    <template #label>{{ t.diocese.label }} · {{ organizationShort(organization, lang) }}</template>
    <template #actions><DirHeart :item="item" /></template>
    <template v-if="organization" #mark><DirOrganizationLogo :organization="organization" :diocese="item.slug" /></template>
    <template #title>{{ name }}</template>
    <p v-if="see">
      {{ t.diocese.see }}: {{ see }}<template v-if="distance != null"> · {{ distanceLabel(distance, lang, directory.country.miles) }}</template>
    </p>
    <p v-if="page">{{ about.lead }}</p>
  </DirSheetHeader>

  <div v-if="diocese.profile" class="pcul nt">
    <span>{{ t.diocese.differs }}</span>
    <p>{{ diocese.profile[lang] }}</p>
  </div>

  <div class="fc">
    <div class="ac">
      <NuxtLink v-if="!page && churches.length" class="bt p1" :to="link({ view: 'diocese', slug: item.slug })" :prefetch="false"
        ><DirIcon name="pin" />{{ t.organizations.seeChurches }} ({{ churches.length }})</NuxtLink
      >
      <a v-if="parishes" class="bt" :class="churches.length ? 'p3' : 'p1'" :href="parishes" target="_blank" rel="noopener"
        ><DirIcon name="pin" />{{ t.diocese.findParish }}</a
      >
      <button
        type="button"
        class="bt p3"
        @click="share(name, [name, organizationName(organization, lang), see && `${t.diocese.see}: ${see}`], link({ view: 'diocese', slug: item.slug }))"
      >
        <DirIcon name="share" />{{ t.common.share }}
      </button>
    </div>
    <p v-if="organization?.finder && !churches.length" class="mut peq">{{ t.diocese.findParishHint }}</p>
    <section v-if="territory" class="bl">
      <h3>{{ t.diocese.territory }}</h3>
      <p>{{ territory }}</p>
    </section>
    <DirProfile :item="item" />
    <section v-if="diocese.flyingBishop" class="bl">
      <p>{{ t.diocese.flyingBishop(diocese.flyingBishop) }}</p>
    </section>
    <p class="mut peq">{{ t.diocese.inherits }}</p>
    <a v-if="organization" class="lk" :href="link({ view: 'organization', slug: organization.slug })" @click="openOrganization(organization.slug, $event)"
      >{{ organizationName(organization, lang) }} <DirIcon name="arrow"
    /></a>
    <DirOrdo :organization="item.organization" medium="diocese" :target="{ field: 'book', item }" />
    <DirNearby :item="item" />
    <section v-if="page && churches.length" class="bl">
      <h3>{{ t.common.churches(churches.length) }}</h3>
      <ul class="dir-lines">
        <li v-for="entry in churches" :key="entry.key">
          <a :href="itemLink(entry)" @click="openItem(entry, $event)">{{ entry.name }}</a><span v-if="entry.city" class="mut">{{
            ` ${cityName(entry.city, lang, entry.region)}`
          }}</span>
        </li>
      </ul>
    </section>
    <section v-if="page && about.questions.length" class="bl"><DirQuestions :title="t.place.known" :items="about.questions" /></section>
  </div>
  <div class="pef">
    <DirReportAction class="bt p3" :target="target">{{ t.report.title }}</DirReportAction>
  </div>
</template>
