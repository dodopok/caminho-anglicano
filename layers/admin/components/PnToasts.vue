<script setup lang="ts">
const { toasts, dismiss } = usePanel()
</script>

<template>
  <TransitionGroup name="pn-toast" tag="div" class="pn-toasts" role="status" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="pn-toast" :class="`is-${toast.tone}`">
      <span v-if="toast.busy" class="pn-spin" aria-hidden="true" />
      <PnIcon v-else :name="toast.tone === 'bad' ? 'warning' : 'check'" />
      <p>{{ toast.text }}</p>
      <a v-if="toast.link" :href="toast.link.to" target="_blank" rel="noopener">{{ toast.link.label }}</a>
      <button v-if="toast.action" type="button" @click="toast.action.run(), dismiss(toast.id)">{{ toast.action.label }}</button>
      <button type="button" class="pn-toast-x" aria-label="Fechar aviso" @click="dismiss(toast.id)"><PnIcon name="close" /></button>
    </div>
  </TransitionGroup>
</template>
