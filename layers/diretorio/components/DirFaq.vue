<script setup lang="ts">
import type { FaqGroup } from '../lib/seo'

/** Perguntas frequentes em grupos: a lista de assuntos de um lado, as perguntas do outro. */
const props = defineProps<{ groups: FaqGroup[] }>()
const { t } = useDirectory()

const current = ref(props.groups[0]?.id)
const tabs = useTemplateRef<HTMLButtonElement[]>('tabs')

/** As setas passam de um assunto para outro, como em qualquer lista de abas. */
function move(event: KeyboardEvent, index: number) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  const next = (index + step + props.groups.length) % props.groups.length
  current.value = props.groups[next]!.id
  tabs.value?.[next]?.focus()
}
</script>

<template>
  <div class="prg">
    <div class="prt">
      <h2>{{ t.home.faqTitle }}</h2>
      <p class="mut">{{ t.home.faqText }}</p>
      <div class="pra" role="tablist" :aria-label="t.home.faqTitle">
        <button
          v-for="(group, index) in groups"
          :id="`dir-faq-${group.id}`"
          :key="group.id"
          ref="tabs"
          type="button"
          role="tab"
          :aria-selected="group.id === current"
          :aria-controls="`dir-faq-painel-${group.id}`"
          :tabindex="group.id === current ? 0 : -1"
          @click="current = group.id"
          @keydown="move($event, index)"
        >
          {{ group.title }}<small>{{ group.items.length }}</small>
        </button>
      </div>
    </div>
    <!-- Os outros assuntos ficam na página, só escondidos, para quem lê o código dela. -->
    <div
      v-for="group in groups"
      v-show="group.id === current"
      :id="`dir-faq-painel-${group.id}`"
      :key="group.id"
      class="prp"
      role="tabpanel"
      :aria-labelledby="`dir-faq-${group.id}`"
    >
      <DirQuestion v-for="([question, answer], index) in group.items" :key="question" :question="question" :open="index === 0">{{ answer }}</DirQuestion>
    </div>
  </div>
</template>
