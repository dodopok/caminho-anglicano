<script setup lang="ts">
import type { Pair } from '../lib/text'

/** Perguntas de uma página de lugar, diocese ou jurisdição (`lib/about.ts`), as mesmas que vão no JSON-LD. */
defineProps<{ title: string; items: Pair[] }>()
</script>

<template>
  <h2>{{ title }}</h2>
  <div class="faq">
    <DirQuestion v-for="([question, answer], index) in items" :key="question" :question="question" :open="index < 2">{{ answer }}</DirQuestion>
  </div>
</template>
