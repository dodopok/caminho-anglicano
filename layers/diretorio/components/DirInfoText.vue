<script setup lang="ts">
import { infoParts } from '../lib/info'
import type { InfoView } from '../lib/routes'

/** Texto com links: os de fora abrem em outra aba, os outros levam a uma página de informações. */
defineProps<{ text: string }>()
const { link } = useDirectory()
</script>

<template>
  <template v-for="(part, index) in infoParts(text)" :key="index">
    <a v-if="part.href?.startsWith('https:')" :href="part.href" target="_blank" rel="noopener">{{ part.text }}</a>
    <a v-else-if="part.href?.startsWith('mailto:')" :href="part.href">{{ part.text }}</a>
    <NuxtLink v-else-if="part.href" :to="link({ view: part.href as InfoView })">{{ part.text }}</NuxtLink>
    <template v-else>{{ part.text }}</template>
  </template>
</template>
