<script setup lang="ts">
import type { ReportChurch, ReportFieldId } from '../utils/churchReport'

withDefaults(defineProps<{
  church: ReportChurch
  field: ReportFieldId
  /** Do que se trata, para quem usa leitor de tela: "horários", "endereço"... */
  subject: string
  /** Outro convite quando o dado falta, em vez de estar errado */
  label?: string
}>(), {
  label: 'Está errado?'
})

const { openReport } = useChurchContribution()
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-600 whitespace-nowrap transition-colors hover:border-amber-500 hover:text-amber-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
    :aria-label="`${label} Avisar: ${subject}`"
    @click="openReport(church, field)"
  >
    <ReportFlagIcon class="w-3.5 h-3.5" />
    {{ label }}
  </button>
</template>
