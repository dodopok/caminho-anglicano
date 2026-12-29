<script setup lang="ts">
import { cityLabel, organizationName, organizationShort, regionName, type Item } from '../lib/directory'
import { distanceLabel } from '../lib/geo'
import type { ReportTarget } from '../lib/report'

const props = defineProps<{ item: Item; page?: boolean; distance?: number | null }>()
const emit = defineEmits<{ close: [] }>()
const { t, lang, directory, link, openOrganization } = useDirectory()
const share = useShare()

const diocese = computed(() => props.item.diocese!)
const organization = computed(() => directory.value.organizations.get(props.item.organization))
const see = computed(() => (props.item.city ? cityLabel(props.item, directory.value, '') : ''))
const territory = computed(() =>
  props.item.anywhere && !props.item.regions.length ? t.diocese.anywhere : props.item.regions.map((code) => regionName(directory.value, code, lang)).join(', '),
)
const parishes = computed(() => organization.value?.finder ?? diocese.value.website ?? organization.value?.website)
const target = computed<ReportTarget>(() => ({ field: 'page', item: props.item }))
</script>

<template>
  <DirSheetHeader :page="page" @close="emit('close')">
    <template #label>{{ t.diocese.label }} · {{ organizationShort(organization, lang) }}</template>
    <template #actions><DirHeart :item="item" /></template>
    <template #title>{{ item.name }}</template>
    <p v-if="see">
      {{ t.diocese.see }}: {{ see }}<template v-if="distance != null"> · {{ distanceLabel(distance, lang, directory.country.miles) }}</template>
    </p>
  </DirSheetHeader>

  <div v-if="diocese.profile" class="pcul nt">
    <span>{{ t.diocese.differs }}</span>
    <p>{{ diocese.profile[lang] }}</p>
  </div>

  <div class="fc">
    <div class="ac">
      <a v-if="parishes" class="bt p1" :href="parishes" target="_blank" rel="noopener"><DirIcon name="pin" />{{ t.diocese.findParish }}</a>
      <button
        type="button"
        class="bt p3"
        @click="
          share(item.name, [item.name, organizationName(organization, lang), see && `${t.diocese.see}: ${see}`], link({ view: 'diocese', slug: item.slug }))
        "
      >
        <DirIcon name="share" />{{ t.common.share }}
      </button>
    </div>
    <p v-if="organization?.finder" class="mut peq">{{ t.diocese.findParishHint }}</p>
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
  </div>
  <div class="pef">
    <DirReportAction class="bt p3" :target="target">{{ t.report.title }}</DirReportAction>
  </div>
</template>
