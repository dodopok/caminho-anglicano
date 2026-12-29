<script setup lang="ts">
defineProps<{ question: string; open?: boolean }>()
</script>

<template>
  <details :open="open">
    <summary>{{ question }}<DirIcon name="down" /></summary>
    <p><slot /></p>
  </details>
</template>
