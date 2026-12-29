<script setup lang="ts">
/** Cabeçalho da folha, ou o título da página quando o conteúdo abre em tela própria. */
withDefaults(defineProps<{ name?: string; page?: boolean }>(), { name: 'sheet' })
const emit = defineEmits<{ close: [] }>()
const { t } = useDirectory()
</script>

<template>
  <div class="fcab">
    <div v-if="$slots.label || $slots.actions || !page" class="fx">
      <span><slot name="label" /></span>
      <span class="fxa">
        <slot name="actions" />
        <button v-if="!page" type="button" :aria-label="t.common.close" @click="emit('close')"><DirIcon name="close" /></button>
      </span>
    </div>
    <slot name="mark" />
    <component :is="page ? 'h1' : 'h2'" :id="page ? 'page-title' : `${name}-title`" tabindex="-1"><slot name="title" /></component>
    <slot />
  </div>
</template>
