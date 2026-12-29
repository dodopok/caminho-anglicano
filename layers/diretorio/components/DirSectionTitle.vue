<script setup lang="ts">
import type { ReportTarget } from '../lib/report'

defineProps<{ target: ReportTarget }>()
</script>

<template>
  <div class="sh">
    <h3><slot /></h3>
    <DirReportButton :target="target" />
  </div>
</template>
