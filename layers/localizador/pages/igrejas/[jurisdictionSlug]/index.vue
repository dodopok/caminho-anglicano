<script setup lang="ts">
import type { Church, Jurisdiction } from '../../../types/church'
import { SITE_URL, churchPath, jurisdictionPathSegment, serializeJsonLd } from '../../../utils/churchPage'

const route = useRoute()
const jurisdictionSlug = jurisdictionPathSegment(route.params.jurisdictionSlug as string)

// Busca no servidor: a lista de igrejas já sai no HTML que o Google lê
const { data: jurisdictions, error: jurisdictionsError } = await useAsyncData<Jurisdiction[]>(
  'jurisdictions',
  () => $fetch<Jurisdiction[]>('/api/jurisdictions'),
  { default: () => [] }
)
const jurisdiction = computed(() =>
  jurisdictions.value.find(j => j.slug.toLowerCase() === jurisdictionSlug) || null
)

const { data: churches, error: churchesError } = await useAsyncData<Church[]>(
  `churches-jurisdiction-${jurisdictionSlug}`,
  async () => jurisdiction.value
    ? await $fetch<Church[]>(`/api/churches/jurisdiction/${jurisdiction.value.id}`)
    : [],
  { default: () => [] }
)

const hasFailed = computed(() => !!(jurisdictionsError.value || churchesError.value))
const path = `/igrejas/${jurisdictionSlug}`
const requestEvent = useRequestEvent()

if (hasFailed.value || !jurisdiction.value) {
  if (requestEvent) setResponseStatus(requestEvent, hasFailed.value ? 503 : 404)
} else if (route.path.replace(/\/+$/, '') !== path) {
  await navigateTo({ path, query: route.query }, { redirectCode: 301, replace: true })
}

// Group churches by state
const churchesByState = computed(() => {
  const grouped = new Map<string, Church[]>()

  churches.value.forEach(church => {
    const state = church.state
    if (!grouped.has(state)) {
      grouped.set(state, [])
    }
    grouped.get(state)!.push(church)
  })

  // Sort states alphabetically
  return new Map([...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0])))
})

// SEO
const title = computed(() =>
  jurisdiction.value
    ? `${jurisdiction.value.name} - Igrejas Anglicanas no Brasil | Caminho Anglicano`
    : 'Jurisdição Anglicana | Caminho Anglicano'
)

const description = computed(() => {
  if (!jurisdiction.value) return 'Conheça as jurisdições anglicanas no Brasil'

  const churchCount = churches.value.length
  const desc = jurisdiction.value.description ||
    `${jurisdiction.value.fullName} - Conheça as ${churchCount} ${churchCount === 1 ? 'igreja' : 'igrejas'} anglicanas desta jurisdição no Brasil.`

  return desc
})

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  twitterCard: 'summary',
  robots: () => jurisdiction.value ? undefined : 'noindex'
})

// Structured data
const structuredData = computed(() => {
  if (!jurisdiction.value) return {}

  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: jurisdiction.value.fullName,
    description: jurisdiction.value.description,
    url: `${SITE_URL}${path}`,
    ...(jurisdiction.value.website && { sameAs: [jurisdiction.value.website] })
  }
})

useHead({
  link: () => jurisdiction.value ? [{ rel: 'canonical', href: `${SITE_URL}${path}` }] : [],
  script: () => jurisdiction.value
    ? [{ type: 'application/ld+json', innerHTML: serializeJsonLd(structuredData.value) }]
    : []
})
</script>

<template>
  <div class="min-h-screen bg-gray-50">
    <div v-if="hasFailed || !jurisdiction" class="px-4">
      <ChurchPageMissing
        :title="hasFailed ? 'Não conseguimos carregar esta página' : 'Não achamos esta jurisdição'"
        :text="hasFailed ? 'Tente de novo em instantes.' : 'Veja a lista de igrejas e jurisdições que estão no site.'"
      />
    </div>

    <!-- Jurisdiction details -->
    <div v-else>
      <!-- Header -->
      <div class="bg-white border-b-4" :style="{ borderColor: jurisdiction.color }">
        <div class="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <!-- Breadcrumb -->
          <nav class="mb-6">
            <ol class="flex items-center space-x-2 text-sm">
              <li>
                <NuxtLink to="/" class="text-blue-600 hover:text-blue-800 hover:underline">
                  Início
                </NuxtLink>
              </li>
              <li class="text-gray-400">/</li>
              <li>
                <NuxtLink to="/localizador" class="text-blue-600 hover:text-blue-800 hover:underline">
                  Localizador
                </NuxtLink>
              </li>
              <li class="text-gray-400">/</li>
              <li class="text-gray-700 font-medium">{{ jurisdiction.name }}</li>
            </ol>
          </nav>

          <!-- Jurisdiction header -->
          <div class="mb-6">
            <div class="flex items-center mb-3">
              <div
                class="w-1 h-12 rounded mr-4"
                :style="{ backgroundColor: jurisdiction.color }"
              />
              <div>
                <h1 class="text-3xl sm:text-4xl font-bold text-gray-900">
                  {{ jurisdiction.name }}
                </h1>
                <p class="text-lg text-gray-600 mt-1">
                  {{ jurisdiction.fullName }}
                </p>
              </div>
            </div>

            <!-- Description -->
            <p v-if="jurisdiction.description" class="text-gray-700 leading-relaxed max-w-3xl">
              {{ jurisdiction.description }}
            </p>

            <div class="mt-4 flex flex-wrap gap-3">
              <NuxtLink
                :to="`/localizador?jurisdicao=${jurisdiction.slug.toLowerCase()}`"
                class="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
              >
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
                Ver no mapa
              </NuxtLink>
              <a
                v-if="jurisdiction.website"
                :href="jurisdiction.website"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
              >
                <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                </svg>
                Visitar website
              </a>
            </div>
          </div>

          <!-- Stats -->
          <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div class="bg-gray-50 rounded-lg p-4">
              <div class="text-3xl font-bold" :style="{ color: jurisdiction.color }">
                {{ churches.length }}
              </div>
              <div class="text-sm text-gray-600">
                {{ churches.length === 1 ? 'Igreja' : 'Igrejas' }}
              </div>
            </div>

            <div class="bg-gray-50 rounded-lg p-4">
              <div class="text-3xl font-bold" :style="{ color: jurisdiction.color }">
                {{ churchesByState.size }}
              </div>
              <div class="text-sm text-gray-600">
                {{ churchesByState.size === 1 ? 'Estado' : 'Estados' }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Churches list -->
      <div class="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <!-- No results -->
        <div v-if="churches.length === 0" class="text-center py-12">
          <svg class="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 class="text-xl font-medium text-gray-900 mb-2">
            Nenhuma igreja encontrada
          </h3>
          <p class="text-gray-600">
            Esta jurisdição ainda não possui igrejas cadastradas
          </p>
        </div>

        <!-- Churches grouped by state -->
        <div v-else class="space-y-8">
          <div v-for="[state, stateChurches] in churchesByState" :key="state">
            <!-- State header -->
            <h2 class="text-2xl font-bold text-gray-900 mb-4 flex items-center">
              <svg class="w-6 h-6 mr-2" :style="{ color: jurisdiction.color }" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>
              </svg>
              {{ state }}
              <span class="ml-2 text-lg font-normal text-gray-600">
                ({{ stateChurches.length }} {{ stateChurches.length === 1 ? 'igreja' : 'igrejas' }})
              </span>
            </h2>

            <!-- Churches grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <NuxtLink
                v-for="church in stateChurches"
                :key="church.id"
                :to="churchPath(church)"
                class="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow overflow-hidden group"
              >
                <!-- Color bar -->
                <div class="h-2" :style="{ backgroundColor: jurisdiction.color }"/>

                <div class="p-6">
                  <!-- Church name -->
                  <h3 class="text-xl font-bold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                    {{ church.name }}
                  </h3>

                  <!-- Location -->
                  <div class="flex items-start text-gray-600 mb-3">
                    <svg class="w-5 h-5 mr-2 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <div>
                      <p class="text-sm">{{ church.city }}</p>
                    </div>
                  </div>

                  <!-- Description preview -->
                  <p v-if="church.description" class="text-gray-600 text-sm line-clamp-2 mb-3">
                    {{ church.description }}
                  </p>

                  <!-- View details -->
                  <div class="flex items-center text-blue-600 font-medium text-sm">
                    Ver detalhes
                    <svg class="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </NuxtLink>
            </div>
          </div>
        </div>

        <ChurchContributionBand class="mt-12" />
      </div>

      <BaseFooter />
    </div>
  </div>
</template>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
