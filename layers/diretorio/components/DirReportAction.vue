<script setup lang="ts">
import type { ReportTarget } from '../lib/report'

/** Botão grande de avisar um erro. Sem alvo, primeiro pergunta qual é a página. */
defineProps<{ target?: ReportTarget }>()
const { report } = useDirectory()
</script>

<template>
  <button type="button" @click="report = target ?? 'find'"><DirIcon name="flag" /><slot /></button>
</template>
