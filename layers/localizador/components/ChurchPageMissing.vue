<script setup lang="ts">
defineProps<{ title: string, text: string }>()
</script>

<template>
  <div class="max-w-lg mx-auto text-center py-16 sm:py-24">
    <h1 class="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mb-3">{{ title }}</h1>
    <p class="text-slate-600 leading-relaxed mb-8">{{ text }}</p>
    <div class="flex flex-col items-center gap-6">
      <NuxtLink
        to="/igrejas"
        class="inline-flex items-center justify-center min-h-12 px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
      >
        Procurar igrejas
      </NuxtLink>
      <ChurchContributionButtons />
    </div>
  </div>
</template>
