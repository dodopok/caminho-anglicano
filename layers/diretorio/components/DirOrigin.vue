<script setup lang="ts">
/** De onde veio esta parte da ficha: "Fonte: stpaulsbrighton.ca". */
const props = defineProps<{ url?: string }>()
const { t } = useDirectory()
const name = computed(() => {
  const host = /^https?:\/\/(?:www\.)?([^/:]+)/.exec(props.url ?? '')?.[1]
  return host === 'overturemaps.org' ? 'Overture Maps' : host
})
</script>

<template>
  <p v-if="name" class="mut peq">
    {{ t.common.source }}: <a :href="url" target="_blank" rel="noopener nofollow">{{ name }}</a>
  </p>
</template>
