<template>
  <Analytics />
  <div class="min-h-screen flex flex-col">
    <NuxtPage />
  </div>
  <!-- Cadastrar igreja e avisar um erro, de qualquer página. Só carrega quando alguém abre. -->
  <LazyChurchContributionModals v-if="hasOpenedContribution" />
</template>

<script setup lang="ts">
import { Analytics } from '@vercel/analytics/vue';

if (import.meta.client && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister()
      console.log('Service worker desregistrado')
    }
  })
}

const route = useRoute()
const { contribution, openFromQuery } = useChurchContribution()
const hasOpenedContribution = ref(false)

watch(contribution, (value) => {
  if (value) hasOpenedContribution.value = true
})

onMounted(() => {
  if (!contribution.value) openFromQuery(route.query)
})

useHead({
  script: [
    {
      src: 'https://www.googletagmanager.com/gtag/js?id=G-4509983CLQ',
      async: true
    },
    {
      innerHTML: `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', 'G-4509983CLQ');
      `
    }
  ]
})
</script>

<style>
/* CSS crítico inline para prevenir FOUC */
html {
  opacity: 1;
}

/* Reset básico inline antes do Tailwind carregar */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>
