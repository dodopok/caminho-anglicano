<script setup lang="ts">
import type { Change } from '../lib/form'

/** Antes e depois, uma mudança por linha; cada uma pode voltar atrás sozinha. */
defineProps<{ changes: Change[], fixed?: boolean }>()
defineEmits<{ revert: [key: string] }>()
</script>

<template>
  <TransitionGroup name="pn-row" tag="ul" class="pn-changes">
    <li v-for="change in changes" :key="change.key">
      <b>{{ change.label }}</b>
      <div>
        <del v-if="change.before">{{ change.before }}</del>
        <del v-else class="is-none">vazio</del>
        <PnIcon name="arrow" />
        <ins v-if="change.after">{{ change.after }}</ins>
        <ins v-else class="is-none">{{ change.key.startsWith('answers.') ? 'segue a jurisdição' : 'vazio' }}</ins>
      </div>
      <button v-if="!fixed" type="button" class="pn-round" :aria-label="`Voltar atrás em ${change.label}`" @click="$emit('revert', change.key)"><PnIcon name="undo" /></button>
    </li>
  </TransitionGroup>
</template>
