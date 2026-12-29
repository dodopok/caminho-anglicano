<script setup lang="ts">
import type { Church } from '../../../types/church'
import {
  SITE_URL,
  churchDescription,
  churchPath,
  churchStructuredData,
  churchTitle,
  serializeJsonLd
} from '../../../utils/churchPage'

const route = useRoute()
const slug = route.params.slug as string

// Busca no servidor: nome, endereço e horários já saem no HTML que o Google lê
const { data: church, error } = await useAsyncData(
  `church-${slug}`,
  () => $fetch<Church>(`/api/churches/slug/${encodeURIComponent(slug)}`)
)

const isNotFound = computed(() => !church.value && (!error.value || error.value.statusCode === 404))
const requestEvent = useRequestEvent()

if (church.value) {
  // Um endereço só por igreja: maiúsculas ou jurisdição antiga levam ao endereço certo
  const path = churchPath(church.value)
  if (route.path.replace(/\/+$/, '') !== path) {
    await navigateTo({ path, query: route.query }, { redirectCode: 301, replace: true })
  }
} else if (requestEvent) {
  // 503 numa falha do banco: o Google volta depois, em vez de tirar a página da busca
  setResponseStatus(requestEvent, isNotFound.value ? 404 : 503)
}

// O mapa leva para cá com ?avisar: abre o aviso já com esta igreja escolhida
const { openReport } = useChurchContribution()
onMounted(() => {
  if (church.value && 'avisar' in route.query) openReport(church.value)
})

const title = computed(() => church.value ? churchTitle(church.value) : 'Igreja não encontrada | Caminho Anglicano')
const description = computed(() => church.value ? churchDescription(church.value) : undefined)

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogImage: `${SITE_URL}/android-chrome-512x512.png`,
  ogUrl: () => church.value ? `${SITE_URL}${churchPath(church.value)}` : undefined,
  ogType: 'website',
  twitterCard: 'summary',
  robots: () => church.value ? undefined : 'noindex'
})

useHead({
  link: () => church.value
    ? [{ rel: 'canonical', href: `${SITE_URL}${churchPath(church.value)}` }]
    : [],
  script: () => church.value
    ? [{ type: 'application/ld+json', innerHTML: serializeJsonLd(churchStructuredData(church.value)) }]
    : []
})
</script>

<template>
  <div class="min-h-screen flex flex-col bg-gray-50">
    <div class="flex-1 w-full max-w-5xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <ChurchDetails v-if="church" :church="church" />
      <ChurchPageMissing
        v-else-if="isNotFound"
        title="Não achamos esta igreja"
        text="O endereço pode ter mudado, ou a igreja ainda não está no site."
      />
      <ChurchPageMissing
        v-else
        title="Não conseguimos carregar esta igreja"
        text="Tente de novo em instantes."
      />
    </div>

    <BaseFooter />
  </div>
</template>
