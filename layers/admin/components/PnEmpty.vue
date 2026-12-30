<script setup lang="ts">
defineProps<{ title: string, text?: string, retry?: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="pn-empty">
    <DirLogo tone="light" />
    <h2>{{ title }}</h2>
    <p v-if="text" class="mut">{{ text }}</p>
    <button v-if="retry" type="button" class="bt p3" @click="$emit('retry')"><PnIcon name="history" />Tentar de novo</button>
    <slot />
  </div>
</template>
