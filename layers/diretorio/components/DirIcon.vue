<script setup lang="ts">
import { icons, type IconName } from '../lib/icons'

defineProps<{ name: IconName }>()
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -- desenhos fixos de lib/icons.ts -->
  <svg class="i" viewBox="0 0 24 24" aria-hidden="true" v-html="icons[name]" />
</template>
