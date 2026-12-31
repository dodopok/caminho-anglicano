<script setup lang="ts">
import { INFO_UPDATED } from '../lib/info'
import { infoEn } from '../lib/info/en'
import { infoEs } from '../lib/info/es'
import { infoPt } from '../lib/info/pt'
import { LANGUAGE } from '../lib/languages'
import { INFO_VIEWS, type InfoView } from '../lib/routes'

/** Sobre os dados, política editorial, correções, termos e privacidade: um menu e o texto da página aberta. */
const props = defineProps<{ view: InfoView }>()
const { t, lang, link } = useDirectory()

/** No celular o menu rola de lado: a página aberta fica à vista. */
const menu = useTemplateRef<HTMLElement>('menu')
onMounted(() => {
  const box = menu.value
  const current = box?.querySelector<HTMLElement>('[aria-current]')
  if (box && current) box.scrollLeft = current.offsetLeft - (box.clientWidth - current.offsetWidth) / 2
})

const page = computed(() => ({ pt: infoPt, en: infoEn, es: infoEs })[lang][props.view])
const updated = new Date(`${INFO_UPDATED}T12:00:00Z`).toLocaleDateString(LANGUAGE[lang].dates, { dateStyle: 'long', timeZone: 'UTC' })
</script>

<template>
  <section class="mk1 inf1">
    <div class="in">
      <div>
        <h1>{{ t.info.pages[view].title }}</h1>
        <p>{{ t.info.pages[view].text }}</p>
        <p class="peq">{{ t.info.updated }} {{ updated }}</p>
      </div>
    </div>
  </section>
  <section class="band">
    <div class="in prg">
      <nav class="prt" :aria-label="t.info.menu">
        <div ref="menu" class="pra">
          <NuxtLink v-for="name in INFO_VIEWS" :key="name" :to="link({ view: name })" :aria-current="name === view ? 'page' : undefined">{{
            t.info.pages[name].title
          }}</NuxtLink>
        </div>
      </nav>
      <article class="inf">
        <div class="infr">
          <h2>{{ t.info.summary }}</h2>
          <ul>
            <li v-for="point in page.points" :key="point"><DirIcon name="check" />{{ point }}</li>
          </ul>
        </div>
        <DirRequestForm v-if="view === 'corrections'" />
        <section v-for="section in page.sections" :key="section.title">
          <h2>{{ section.title }}</h2>
          <template v-for="(block, index) in section.blocks" :key="index">
            <ul v-if="Array.isArray(block)">
              <li v-for="item in block" :key="item"><DirInfoText :text="item" /></li>
            </ul>
            <p v-else><DirInfoText :text="block" /></p>
          </template>
        </section>
      </article>
    </div>
  </section>
</template>
