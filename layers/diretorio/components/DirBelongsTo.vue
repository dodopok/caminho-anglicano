<script setup lang="ts">
import { dioceseFullName, organizationName, type Item } from '../lib/directory'
import type { Organization } from '../lib/types'

/** No topo da página da igreja: o logo, a jurisdição e, quando sabemos, a diocese. */
defineProps<{ organization: Organization; diocese?: Item }>()
const { lang, link, openItem, openOrganization } = useDirectory()
</script>

<template>
  <span class="per">
    <DirOrganizationLogo :organization="organization" :diocese="diocese?.slug" />
    <span>
      <a
        v-if="!organization.independent"
        :href="link({ view: 'organization', slug: organization.slug })"
        @click="openOrganization(organization.slug, $event)"
        >{{ organizationName(organization, lang) }}</a
      >
      <template v-else>{{ organizationName(organization, lang) }}</template>
      <a v-if="diocese" class="dio" :href="link({ view: 'diocese', slug: diocese.slug })" @click="openItem(diocese, $event)">{{
        dioceseFullName(diocese.name, lang)
      }}</a>
    </span>
  </span>
</template>
