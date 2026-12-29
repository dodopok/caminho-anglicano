<script setup lang="ts">
import { breadcrumbs, focusItem } from '../lib/seo'

/** Página própria de uma igreja, diocese ou jurisdição: o mesmo conteúdo da folha. */
const { page, directory, lang, t } = useDirectory()

/** O conteúdo é o da página, mesmo depois de o país inteiro carregar. */
const item = computed(() => focusItem(page.value, directory.value))
const organization = computed(() => (page.value.route.view === 'organization' ? directory.value.organizations.get(page.value.route.slug) : undefined))
const crumbs = computed(() => breadcrumbs(page.value, directory.value, lang))
</script>

<template>
  <div class="dir-detail">
    <DirCrumbs :crumbs="crumbs" />
    <article class="folha dir-page" :aria-label="t.report.fields.page">
      <DirChurch v-if="item?.church" :item="item" page />
      <DirDiocese v-else-if="item?.diocese" :item="item" page />
      <DirOrganization v-else-if="organization" :organization="organization" page />
    </article>
    <DirNextSteps />
  </div>
</template>
