<script setup lang="ts">
import type { Organization } from '../lib/types'
import { prefersStill } from '../lib/motion'

/** Jurisdições do país numa faixa: no celular corre com o dedo, no computador também com as setas. */
defineProps<{ organizations: Organization[] }>()
const { t, link } = useDirectory()

const strip = useTemplateRef<HTMLElement>('strip')
const atStart = ref(true)
const atEnd = ref(true)

function measure() {
  const element = strip.value
  if (!element) return
  atStart.value = element.scrollLeft < 8
  atEnd.value = element.scrollLeft + element.clientWidth > element.scrollWidth - 8
}
function go(direction: 1 | -1) {
  const element = strip.value
  const card = element?.firstElementChild
  if (!element || !card) return
  const step = card.getBoundingClientRect().width + 14
  const visible = Math.max(1, Math.floor((element.clientWidth * 0.8) / step))
  element.scrollBy({ left: direction * step * visible, behavior: prefersStill() ? 'auto' : 'smooth' })
}

let observer: ResizeObserver | undefined
onMounted(() => {
  if (!strip.value) return
  observer = new ResizeObserver(measure)
  observer.observe(strip.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="band jur">
    <div class="jrg">
      <div class="jrt">
        <h2>{{ t.home.organizationsTitle }}</h2>
        <p class="mut">{{ t.home.organizationsText }}</p>
      </div>
      <div ref="strip" class="tri" @scroll.passive="measure">
        <DirOrganizationCard v-for="organization in organizations" :key="organization.slug" :organization="organization" />
      </div>
      <div class="jrf">
        <NuxtLink class="bt p3" :to="link({ view: 'organizations' })">{{ t.home.compare }}</NuxtLink>
        <div v-if="!atStart || !atEnd" class="set">
          <button type="button" :aria-label="t.home.previous" :disabled="atStart" @click="go(-1)"><DirIcon name="back" /></button>
          <button type="button" :aria-label="t.home.following" :disabled="atEnd" @click="go(1)"><DirIcon name="arrow" /></button>
        </div>
      </div>
    </div>
  </section>
</template>
