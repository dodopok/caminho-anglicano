<script setup lang="ts">
import { seoFor } from '../lib/seo'
import type { PageData } from '../lib/page'
import type { Lang } from '../lib/types'
import '../assets/diretorio.css'

/** Uma página do diretório: busca os dados do endereço, escreve o SEO e escolhe a tela. */
const props = defineProps<{ lang: Lang }>()

const route = useRoute()
const segments = [route.params.rota ?? []].flat().filter(Boolean)
const { data, error } = await useAsyncData(`directory-${props.lang}-${segments.join('/')}`, () => fetchDirectoryPage(props.lang, segments))
if (error.value || !data.value) throw createError({ statusCode: error.value?.statusCode ?? 503, message: 'Diretório indisponível', fatal: true })

const response = data.value
const address = 'redirect' in response ? response.redirect : response.page.route.view === 'missing' ? null : response.paths[props.lang]
const samePath = (a: string, b: string) => decodeURI(a).replace(/\/$/, '') === decodeURI(b).replace(/\/$/, '')
const moved = Boolean(address && !samePath(route.path, address))
if (moved) await navigateTo({ path: address!, query: route.query }, { redirectCode: 301, replace: true })

const page = shallowRef<PageData | null>('redirect' in response ? null : response.page)
const paths = shallowRef('redirect' in response ? { pt: response.redirect, en: response.redirect } : response.paths)
const ready = page.value && !moved ? provideDirectory(props.lang, page as Ref<PageData>, paths) : null

if (page.value?.route.view === 'missing') {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
}

if (ready && page.value) {
  const { directorySites } = useRuntimeConfig().public
  const sites = directorySites as Record<Lang, string>
  const seo = seoFor(page.value, { directory: ready.directory.value, lang: props.lang, origin: sites[props.lang] })
  const canonical = sites[props.lang] + paths.value[props.lang]
  const missing = page.value.route.view === 'missing'
  useHead({
    title: seo.title,
    htmlAttrs: { lang: ready.t.lang },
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
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Gentium+Book+Plus:wght@400;700&family=Source+Sans+3:wght@400..700&display=swap' },
      ...(missing
        ? []
        : [
            { rel: 'canonical', href: canonical },
            { rel: 'alternate', hreflang: 'pt-BR', href: sites.pt + paths.value.pt },
            { rel: 'alternate', hreflang: 'en', href: sites.en + paths.value.en },
            { rel: 'alternate', hreflang: 'x-default', href: sites.en + paths.value.en },
          ]),
    ],
    script: seo.jsonLd.length
      ? [{ type: 'application/ld+json', innerHTML: JSON.stringify({ '@context': 'https://schema.org', '@graph': seo.jsonLd }).replace(/</g, '\\u003c') }]
      : [],
  })
}
</script>

<template>
  <DirFrame v-if="ready && page">
    <DirHome v-if="page.route.view === 'home'" />
    <DirSearch v-else-if="page.route.view === 'search'" />
    <DirQuiz v-else-if="page.route.view === 'quiz'" />
    <DirOrganizations v-else-if="page.route.view === 'organizations'" />
    <DirAddChurch v-else-if="page.route.view === 'add'" />
    <DirBrand v-else-if="page.route.view === 'brand'" />
    <DirPlace v-else-if="page.route.view === 'place'" />
    <DirMissing v-else-if="page.route.view === 'missing'" />
    <DirDetail v-else />
  </DirFrame>
  <div v-else />
</template>
