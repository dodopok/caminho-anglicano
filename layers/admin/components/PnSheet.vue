<script setup lang="ts">
/** Folha por cima da página: sobe no celular, aparece no centro no computador. Foco e Esc são os do `<dialog>`. */
const props = defineProps<{ open: boolean, title: string, wide?: boolean, bare?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const id = useId()

const sync = () => {
  const element = dialog.value
  if (!element || element.open === props.open) return
  if (props.open) element.showModal()
  else element.close()
}
onMounted(sync)
watch(() => props.open, sync, { flush: 'post' })

let outside = false
const onPress = (event: PointerEvent) => (outside = event.target === dialog.value)
</script>

<template>
  <dialog ref="dialog" class="pn-sheet" :class="{ 'is-wide': wide }" :aria-labelledby="id" @close="open && emit('close')" @pointerdown="onPress" @click.self="outside && emit('close')">
    <div v-if="open" class="pn-sheet-in">
      <header class="pn-sheet-head" :class="{ 'pn-sr': bare }">
        <h2 :id="id">{{ title }}</h2>
        <button type="button" class="pn-round" aria-label="Fechar" @click="emit('close')"><PnIcon name="close" /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
