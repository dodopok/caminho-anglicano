<script setup lang="ts">
import { LOGOS, monogram } from '../lib/logos'
import type { Organization } from '../lib/types'

/** O logo da jurisdição num quadro claro; sem logo, a sigla. O nome vem sempre ao lado. */
const props = defineProps<{ organization: Organization }>()

const letters = computed(() => monogram(props.organization))
/** "Independente" e "não confirmada" não são uma igreja: não têm marca. */
const shown = computed(() => !props.organization.independent && !props.organization.unconfirmed)
</script>

<template>
  <span v-if="shown" class="lgj" aria-hidden="true">
    <img
      v-if="LOGOS.has(organization.slug)"
      :src="`/diretorio/logos/${organization.slug}.webp`"
      width="96"
      height="96"
      alt=""
      loading="lazy"
      decoding="async"
    />
    <b v-else :style="{ '--n': Math.max(3, letters.length) }">{{ letters }}</b>
  </span>
</template>
