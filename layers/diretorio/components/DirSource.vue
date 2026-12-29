<script setup lang="ts">
/** Link para a fonte de uma resposta. Várias fontes viram "Fonte 1", "Fonte 2". */
defineProps<{ sources?: string[] }>()
const { t } = useDirectory()
</script>

<template>
  <template v-for="(source, index) in sources ?? []" :key="source">
    {{ ' ' }}<a class="f" :href="source" target="_blank" rel="noopener">{{ t.common.source }}{{ (sources?.length ?? 0) > 1 ? ` ${index + 1}` : '' }}</a>
  </template>
</template>
