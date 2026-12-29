<script setup lang="ts">
import type { ReportChurch } from '../utils/churchReport'

withDefaults(defineProps<{
  title?: string
  text?: string
  church?: ReportChurch | null
}>(), {
  title: 'Falta uma igreja, ou algo está errado?',
  text: 'Quem conhece a comunidade é quem melhor sabe. Cadastrar leva poucos minutos, e avisar um erro não pede nome nem e-mail.',
  church: null
})
</script>

<template>
  <section class="rounded-3xl bg-slate-950 text-white p-7 sm:p-10 relative overflow-hidden">
    <div class="absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(217,119,6,0.18),transparent_60%)]" aria-hidden="true" />
    <div class="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
      <div class="max-w-2xl">
        <h2 class="font-serif text-2xl sm:text-3xl font-bold mb-2">{{ title }}</h2>
        <p class="text-slate-300 leading-relaxed">{{ text }}</p>
      </div>
      <ChurchContributionButtons tone="dark" :church="church" class="shrink-0" />
    </div>
  </section>
</template>
