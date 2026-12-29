<script setup lang="ts">
/** Aviso curto perto dos dados: são públicos, em parte interpretados, e qualquer pessoa pode pedir correção. */
const { t, link } = useDirectory()
</script>

<template>
  <p class="avd peq">
    {{ t.info.notice }} <NuxtLink :to="link({ view: 'data' })" :prefetch="false">{{ t.info.about }}</NuxtLink><span aria-hidden="true"> · </span
    ><NuxtLink :to="link({ view: 'corrections' })" :prefetch="false">{{ t.info.ask }}</NuxtLink>
  </p>
</template>
