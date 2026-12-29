<script setup lang="ts">
import { distanceKm } from '../lib/geo'
import { organizationShort } from '../lib/directory'

/** As folhas da página: uma principal, a da comparação e, por cima, a do aviso de erro. */
const { lang, directory, sheet, closeSheet, report, origin } = useDirectory()

/** Guarda o conteúdo enquanto a folha fecha. */
const shown = shallowRef(sheet.value)
watch(sheet, (value) => value && (shown.value = value))

const item = computed(() =>
  shown.value?.kind === 'item' ? directory.value.items.find((entry) => shown.value?.kind === 'item' && entry.key === shown.value.key) : undefined,
)
const organization = computed(() => (shown.value?.kind === 'organization' ? directory.value.organizations.get(shown.value.slug) : undefined))
const compared = computed(() => (shown.value?.kind === 'compare' ? shown.value.slugs.flatMap((slug) => directory.value.organizations.get(slug) ?? []) : []))
const distance = computed(() => (origin.value && item.value && !item.value.anywhere ? distanceKm(origin.value, item.value) : null))
const contentKey = computed(() =>
  shown.value?.kind === 'item' ? shown.value.key : shown.value?.kind === 'organization' ? shown.value.slug : (shown.value?.kind ?? ''),
)
const comparing = computed(() => sheet.value?.kind === 'compare')
</script>

<template>
  <DirSheet :open="Boolean(sheet) && !comparing" name="sheet" :content-key="contentKey" @close="closeSheet">
    <DirCountries v-if="shown?.kind === 'countries'" @close="closeSheet" />
    <DirFilters v-else-if="shown?.kind === 'filters'" @close="closeSheet" />
    <DirOrganization v-else-if="organization" :key="organization.slug" :organization="organization" @close="closeSheet" />
    <DirDiocese v-else-if="item?.diocese" :key="item.key" :item="item" :distance="distance" @close="closeSheet" />
    <DirChurch v-else-if="item" :key="item.key" :item="item" :from="origin" :distance="distance" @close="closeSheet" />
  </DirSheet>
  <DirSheet :open="comparing" name="compare" wide @close="closeSheet">
    <DirCompare :organizations="compared" :title="compared.map((entry) => organizationShort(entry, lang)).join(' × ')" @close="closeSheet" />
  </DirSheet>
  <DirReport :target="report" @close="report = null" />
</template>
