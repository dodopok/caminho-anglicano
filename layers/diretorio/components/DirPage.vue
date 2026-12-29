<script setup lang="ts">
import { seoFor } from '../lib/seo'
import { globalPaths, INFO_VIEWS, isGlobal, languageOf, type InfoView } from '../lib/routes'
import type { PageResponse } from '../lib/response'
import type { Lang } from '../lib/types'
import '../assets/diretorio.css'

/**
 * O diretório num idioma: escreve o SEO e escolhe a tela do endereço. Continua montado de
 * uma tela para a outra, com o cabeçalho e as abas; só o conteúdo troca.
 */
const props = defineProps<{ lang: Lang }>()

const route = useRoute()
const segments = directorySegments(route.params.rota)
const { data, error } = await useAsyncData(`directory-${props.lang}-${segments.join('/')}`, () => fetchDirectoryPage(props.lang, segments))
const unavailable = (statusCode = 503) => createError({ statusCode, message: 'Diretório indisponível', fatal: true })
if (error.value || !data.value) throw unavailable(error.value?.statusCode)

const first = data.value
const address = rightAddress(first, props.lang, route.path)
if (address) await navigateTo({ path: address, query: route.query }, { redirectCode: 301, replace: true })

const directory = 'redirect' in first || address ? null : provideDirectory(props.lang, first)
if (directory?.page.value.route.view === 'missing') {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
}

/** Endereço da tela mostrada: cada um é uma tela nova. */
const screen = ref(route.path)
const view = computed(() => directory?.page.value.route.view)
const info = computed(() => INFO_VIEWS.find((name): name is InfoView => name === view.value))

async function change(path: string) {
  if (!directory || languageOf(path) !== props.lang || path === screen.value) return
  const open = (response: PageResponse) => {
    if ('redirect' in response) return void navigateTo(response.redirect, { replace: true })
    directory.show(response)
    screen.value = path
  }
  // Normalmente a navegação já trouxe os dados, e a tela troca no mesmo instante.
  const delivered = takePage(path)
  if (delivered) return open(delivered)
  try {
    const response = await fetchDirectoryPage(props.lang, directorySegments(route.params.rota))
    if (route.path === path) open(response)
  } catch (failure) {
    showError(unavailable((failure as { statusCode?: number }).statusCode))
  }
}
watch(() => route.path, change)

const FIRST_FONTS = ['source-sans-3-400-700-latin', 'gentium-book-plus-700-latin']

if (directory) {
  const { directorySites } = useRuntimeConfig().public
  const sites = directorySites as Record<Lang, string>
  const head = computed(() => {
    const paths = view.value && isGlobal(view.value) ? globalPaths(view.value) : directory.paths.value
    const seo = seoFor(directory.page.value, { directory: directory.directory.value, lang: props.lang, origin: sites[props.lang] })
    const canonical = sites[props.lang] + paths[props.lang]
    return {
      title: seo.title,
      htmlAttrs: { lang: directory.t.lang },
      meta: [
        { name: 'description', content: seo.description },
        { name: 'theme-color', content: '#fffcf7' },
        { property: 'og:title', content: seo.title },
        { property: 'og:description', content: seo.description },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: canonical },
        { property: 'og:locale', content: props.lang === 'pt' ? 'pt_BR' : 'en_GB' },
        { property: 'og:image', content: `${sites[props.lang]}/diretorio/og-${props.lang}.jpg` },
        { name: 'twitter:card', content: 'summary_large_image' },
        ...(seo.noindex ? [{ name: 'robots', content: 'noindex, follow' }] : []),
      ],
      link: [
        // As duas fontes que a primeira tela usa, pedidas junto com o CSS (`assets/diretorio.css`).
        ...FIRST_FONTS.map((name) => ({ rel: 'preload', as: 'font' as const, type: 'font/woff2', href: `/diretorio/fontes/${name}.woff2`, crossorigin: '' as const })),
        ...(view.value === 'missing'
          ? []
          : [
              { rel: 'canonical', href: canonical },
              { rel: 'alternate', hreflang: 'pt', href: sites.pt + paths.pt },
              { rel: 'alternate', hreflang: 'en', href: sites.en + paths.en },
              { rel: 'alternate', hreflang: 'x-default', href: sites.en + paths.en },
            ]),
      ],
      script: seo.jsonLd.length
        ? [
            {
              type: 'application/ld+json',
              innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': seo.jsonLd }).replace(/</g, '\\u003c'),
            },
          ]
        : [],
    }
  })
  useHead(head)
}
</script>

<template>
  <DirFrame v-if="directory">
    <DirHome v-if="view === 'home'" :key="screen" />
    <DirSearch v-else-if="view === 'search'" :key="screen" />
    <DirQuiz v-else-if="view === 'quiz'" :key="screen" />
    <DirOrganizations v-else-if="view === 'organizations'" :key="screen" />
    <DirAddChurch v-else-if="view === 'add'" :key="screen" />
    <DirBrand v-else-if="view === 'brand'" :key="screen" />
    <LazyDirInfo v-else-if="info" :key="screen" :view="info" />
    <DirPlace v-else-if="view === 'place'" :key="screen" />
    <DirMissing v-else-if="view === 'missing'" :key="screen" />
    <DirDetail v-else :key="screen" />
  </DirFrame>
  <div v-else />
</template>
