<script setup lang="ts">
import type { ReportChurch } from '../utils/churchReport'

const props = withDefaults(defineProps<{
  /** Quando a página já é de uma igreja, o aviso abre com ela escolhida */
  church?: ReportChurch | null
  /** 'dark' para usar sobre fundo escuro */
  tone?: 'light' | 'dark'
}>(), {
  church: null,
  tone: 'light'
})

const { openAdd, openReport } = useChurchContribution()
</script>

<template>
  <div class="flex flex-col sm:flex-row gap-3">
    <button
      type="button"
      class="inline-flex items-center justify-center gap-2 min-h-12 px-5 py-3 rounded-xl text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
      :class="tone === 'dark' ? 'bg-amber-600 text-white hover:bg-amber-500' : 'bg-amber-700 text-white hover:bg-amber-800'"
      @click="openAdd"
    >
      <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
      </svg>
      Cadastrar igreja
    </button>
    <button
      type="button"
      class="inline-flex items-center justify-center gap-2 min-h-12 px-5 py-3 rounded-xl border text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
      :class="tone === 'dark'
        ? 'border-slate-600 text-white hover:border-slate-400'
        : 'border-slate-300 bg-white text-slate-800 hover:border-amber-500 hover:text-amber-800'"
      @click="openReport(props.church)"
    >
      <ReportFlagIcon class="w-4 h-4" />
      Avisar um erro
    </button>
  </div>
</template>
