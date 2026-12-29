<script setup lang="ts">
import { organizationName } from '../lib/directory'
import type { Organization } from '../lib/types'

/** Cartão de uma jurisdição; na página de comparar, com a caixa de marcar. */
const props = defineProps<{ organization: Organization; comparable?: boolean }>()
const compared = defineModel<boolean>({ default: false })
const { t, lang, directory, link, openOrganization } = useDirectory()

const tags = computed(() => {
  const { family, answers } = props.organization
  const tradition = answers.tradition?.value?.[0]?.[0]
  return [family && t.families[family], tradition && t.traditions[tradition]].filter(Boolean)
})
const count = computed(() => {
  const total = directory.value.totals.byOrganization[props.organization.slug] ?? 0
  if (total) return directory.value.byDiocese ? t.common.dioceses(total) : t.common.churches(total)
  return props.organization.network || directory.value.country.code !== 'BR' ? '' : t.organizations.noChurches
})
</script>

<template>
  <article class="cj">
    <a class="ab" :href="link({ view: 'organization', slug: organization.slug })" @click="openOrganization(organization.slug, $event)">
      <span class="cjt">
        <DirOrganizationLogo :organization="organization" />
        <span>
          <strong>{{ organizationName(organization, lang) }}</strong>
          <span class="tgs"
            ><i v-for="tag in tags" :key="tag">{{ tag }}</i></span
          >
        </span>
      </span>
      <span class="mut">{{ organization.descriptions?.[lang] }}</span>
      <span v-if="!comparable" class="pe">{{ count }}</span>
      <DirIcon name="next" />
    </a>
    <label v-if="comparable" class="cmpl"
      ><span>{{ count }}</span
      ><input v-model="compared" type="checkbox" />{{ t.organizations.compare }}</label
    >
  </article>
</template>
