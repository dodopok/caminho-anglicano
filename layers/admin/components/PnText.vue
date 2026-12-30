<script setup lang="ts">
/** Texto de visitante: quebras de linha e links clicáveis, sem nunca virar HTML. */
const props = defineProps<{ text: string }>()
const parts = computed(() => props.text.split(/(https?:\/\/[^\s"'<>]+[^\s"'<>.,;:)!?])/).map((part, index) => ({ part, link: index % 2 === 1 })))
</script>

<template><span class="pn-text"><template v-for="({ part, link }, index) in parts" :key="index"><a v-if="link" :href="part" target="_blank" rel="noopener noreferrer nofollow">{{ part }}</a><template v-else>{{ part }}</template></template></span></template>
