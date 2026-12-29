<script setup lang="ts">
defineProps<{ question: string }>()
</script>

<template>
  <details>
    <summary>{{ question }}<DirIcon name="down" /></summary>
    <p><slot /></p>
  </details>
</template>
