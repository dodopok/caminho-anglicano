<script setup lang="ts">
withDefaults(defineProps<{ lines?: number }>(), { lines: 5 })
</script>

<template>
  <div class="pn-skeleton" role="status" aria-label="Carregando">
    <span v-for="line in lines" :key="line" :style="{ '--k': line }" />
  </div>
</template>
