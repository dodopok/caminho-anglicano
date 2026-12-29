<script setup lang="ts">
import { reportId, type ReportTarget } from '../lib/report'

/** "Está errado?", ao lado de cada campo. Dois toques avisam, sem login. */
const props = defineProps<{ target: ReportTarget; label?: string }>()
const { t, report } = useDirectory()
const { sent } = useDirectoryReports()

const done = computed(() => sent.value.includes(reportId(props.target)))
</script>

<template>
  <button
    type="button"
    class="err"
    :class="{ ja: done }"
    :aria-label="`${done ? t.report.reported : label || t.report.wrong} ${t.report.fields[target.field]}`"
    @click="report = target"
  >
    <DirIcon v-if="done" name="check" />
    <DirIcon v-else-if="!label" name="flag" />
    {{ done ? t.report.reported : label || t.report.wrong }}
  </button>
</template>
