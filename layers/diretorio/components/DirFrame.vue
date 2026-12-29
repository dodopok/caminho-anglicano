<script setup lang="ts">
import { CONTACT } from '../lib/info/contact'
import { SITE_NAMES } from '../lib/seo'
import type { IconName } from '../lib/icons'
import { INFO_VIEWS, type ToolView } from '../lib/routes'
import type { Lang } from '../lib/types'

/** Cabeçalho, abas do celular, rodapé, folhas e o aviso rápido. */
const { lang, t, page, paths, directory, link, openSheet, report, toast, quiz } = useDirectory()
const { fullscreen, heading } = useDirectoryFrame()
const route = useRoute()

const view = computed(() => page.value.route.view)
/** O quiz toma a tela inteira enquanto a pessoa responde. */
const immersive = computed(() => view.value === 'quiz' && !quiz.value.done)

const tabs: Array<{ view: ToolView & ('search' | 'quiz' | 'organizations' | 'add'); icon: IconName }> = [
  { view: 'search', icon: 'search' },
  { view: 'quiz', icon: 'compass' },
  { view: 'organizations', icon: 'list' },
  { view: 'add', icon: 'plus' },
]
/** A aba acende no toque, para onde a pessoa está indo, e não só quando a tela chega. */
const isCurrent = (tab: ToolView) => (heading.value ? heading.value === link({ view: tab }) : tab === view.value)
const marker = computed(() => tabs.findIndex((tab) => isCurrent(tab.view)))
const country = computed(() => directory.value.country)
/** Nome curto no botão do cabeçalho: "EUA", "USA". */
const countryShort = computed(() =>
  country.value.code === 'US' ? (lang === 'pt' ? 'EUA' : 'USA') : (country.value.short?.[lang] ?? country.value.names[lang]),
)
const name = SITE_NAMES[lang].split(' ')

/** O aviso sobe para a camada das folhas; reabrir o põe por cima da que estiver aberta. */
const toastBox = useTemplateRef<HTMLElement>('toastBox')
const toastOn = ref(false)
const toastText = ref('')
watch(toast, (value) => {
  toastOn.value = false
  if (!value) return
  toastText.value = value
  const element = toastBox.value
  if (element && 'showPopover' in element) {
    if (element.matches(':popover-open')) element.hidePopover()
    element.showPopover()
  }
  requestAnimationFrame(() => (toastOn.value = true))
})

const languages: Array<{ code: Lang; label: string; tag: string }> = [
  { code: 'pt', label: 'Português', tag: 'pt-BR' },
  { code: 'en', label: 'English', tag: 'en' },
]
const { directorySites } = useRuntimeConfig().public
const sites = directorySites as Record<Lang, string>
/** Com os dois idiomas no mesmo domínio o link é interno; senão, vai para o outro site. */
const languageLink = (code: Lang) => {
  const query = view.value === 'search' ? route.fullPath.split('?')[1] : ''
  return (sites.pt === sites.en || code === lang ? '' : sites[code]) + paths.value[code] + (query ? `?${query}` : '')
}
</script>

<template>
  <div class="dir" :class="{ preso: fullscreen, noquiz: immersive }" :data-v="view">
    <a class="dir-skip" href="#app">{{ t.common.skip }}</a>
    <header id="topo">
      <div class="in">
        <NuxtLink class="marca" :to="link({ view: 'home' })" :aria-label="SITE_NAMES[lang]"
          ><DirLogo tone="light" /><span>{{ name[0] }}<br />{{ name[1] }}</span></NuxtLink
        >
        <nav class="m" :aria-label="t.common.menu">
          <NuxtLink
            v-for="tab in tabs"
            :key="tab.view"
            :to="link({ view: tab.view })"
            :class="{ cta: tab.view === 'add' }"
            :aria-current="isCurrent(tab.view) ? 'page' : undefined"
            >{{ t.nav[tab.view] }}</NuxtLink
          >
        </nav>
        <button
          type="button"
          class="pais"
          :aria-label="`${t.country.searchingIn} ${country.names[lang]}. ${t.country.change}`"
          @click="openSheet({ kind: 'countries' })"
        >
          <DirIcon name="world" /><span>{{ countryShort }}</span
          ><DirIcon name="down" />
        </button>
        <div class="idi" role="group" aria-label="Idioma / Language">
          <NuxtLink
            v-for="option in languages"
            :key="option.code"
            :to="languageLink(option.code)"
            :lang="option.tag"
            :hreflang="option.tag"
            :aria-label="option.label"
            :aria-current="option.code === lang ? 'true' : undefined"
            >{{ option.code.toUpperCase() }}</NuxtLink
          >
        </div>
      </div>
    </header>
    <main id="app" tabindex="-1"><slot /></main>
    <footer id="rodape">
      <div class="in">
        <p class="peq">{{ t.footer.about }} {{ t.info.notice }}</p>
        <div class="l">
          <NuxtLink :to="link({ view: 'add' })">{{ t.home.addButton }}</NuxtLink>
          <button type="button" @click="report = 'find'">{{ t.report.title }}</button>
          <NuxtLink v-for="info in INFO_VIEWS" :key="info" :to="link({ view: info })" :aria-current="view === info ? 'page' : undefined">{{
            t.info.pages[info].title
          }}</NuxtLink>
          <NuxtLink :to="link({ view: 'brand' })">{{ t.footer.brand }}</NuxtLink>
          <NuxtLink v-if="lang === 'pt'" to="/">{{ t.footer.portal }}</NuxtLink>
        </div>
        <p class="peq resp">
          {{ t.footer.contact }}
          <a :href="`mailto:${CONTACT.email}`">{{ CONTACT.email }}</a><span aria-hidden="true"> · </span
          ><a :href="CONTACT.instagram" target="_blank" rel="noopener">Instagram {{ CONTACT.handle }}</a>
        </p>
        <p class="peq">{{ t.common.credits }}</p>
      </div>
    </footer>
    <nav id="abas" :class="{ sem1: marker < 0 }" :style="{ '--ab': Math.max(0, marker) }" :aria-label="t.common.main">
      <NuxtLink v-for="tab in tabs" :key="tab.view" :to="link({ view: tab.view })" :aria-current="isCurrent(tab.view) ? 'page' : undefined"
        ><DirIcon :name="tab.icon" /><span>{{ t.tabs[tab.view] }}</span></NuxtLink
      >
    </nav>
    <DirSheets />
    <div id="aviso" ref="toastBox" popover="manual" role="status" aria-live="polite" :class="{ v: toastOn }">{{ toastText }}</div>
  </div>
</template>
