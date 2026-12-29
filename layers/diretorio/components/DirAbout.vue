<script setup lang="ts">
import { organizationName, type Item } from '../lib/directory'
import type { Organization } from '../lib/types'

/** Na página da igreja: de que jurisdição e diocese ela é, e o que essa jurisdição afirma. */
defineProps<{ organization: Organization; diocese?: Item }>()
const { t, lang, link, openOrganization } = useDirectory()
</script>

<template>
  <article class="jur">
    <header>
      <DirOrganizationLogo :organization="organization" />
      <div>
        <h4>{{ organizationName(organization, lang) }}</h4>
        <p v-if="organization.family" class="mut">{{ t.families[organization.family] }}</p>
      </div>
    </header>
    <p v-if="organization.descriptions?.[lang]">{{ organization.descriptions[lang] }}</p>
    <DirPositions v-if="!organization.independent" :organization="organization">
      <DirAboutDiocese v-if="diocese" :diocese="diocese" />
    </DirPositions>
    <dl v-else-if="diocese" class="fat"><DirAboutDiocese :diocese="diocese" /></dl>
    <a
      v-if="!organization.independent"
      class="vai"
      :href="link({ view: 'organization', slug: organization.slug })"
      @click="openOrganization(organization.slug, $event)"
      >{{ t.organizations.understandThis }}<DirIcon name="arrow"
    /></a>
  </article>
</template>
