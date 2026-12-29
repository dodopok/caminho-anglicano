<script setup lang="ts">
import { organizationName } from '../lib/directory'

/** Onde só conhecemos a igreja nacional: o que sabemos dela e a lista oficial. */
defineProps<{ bare?: boolean; page?: boolean }>()
const { t, lang, directory, link } = useDirectory()

const OFFICIAL_LIST = 'https://www.anglicancommunion.org/member-churches/'
const organization = computed(() => [...directory.value.organizations.values()][0])
/** Onde a província abençoa casais, costuma haver capelanias em inglês das dioceses da Europa. */
const hasChaplaincies = computed(() => organization.value?.answers.marriage?.value === 'blessings')
</script>

<template>
  <component :is="bare ? 'div' : 'section'" :class="{ band: !bare }">
    <div :class="{ in: !bare }" :style="bare ? undefined : { maxWidth: '820px' }">
      <h1 v-if="page" style="margin-bottom: 22px">{{ directory.country.names[lang] }}</h1>
      <article class="rc" style="--k: 0">
        <span class="tgs"
          ><i>{{ t.province.label }}</i
          ><i>{{ t.families.communion }}</i></span
        >
        <div class="cjt">
          <DirOrganizationLogo v-if="organization" :organization="organization" />
          <h3>{{ organizationName(organization, lang) || directory.country.names[lang] }}</h3>
        </div>
        <p>{{ t.province.text }}</p>
        <p v-if="hasChaplaincies">{{ t.province.chaplaincies }}</p>
        <DirPositions v-if="organization" :organization="organization" />
        <div class="ac">
          <a class="bt p2" :href="OFFICIAL_LIST" target="_blank" rel="noopener">{{ t.province.officialList }}</a>
          <NuxtLink class="bt p3" :to="link({ view: 'add' })">{{ t.home.addButton }}</NuxtLink>
        </div>
      </article>
    </div>
  </component>
</template>
