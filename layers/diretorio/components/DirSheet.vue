<script setup lang="ts">
/**
 * Folha que sobe por cima da página. No celular ela acompanha o dedo e fecha ao
 * arrastar para baixo; o foco e a tecla Esc são os do próprio `<dialog>`.
 */
const props = withDefaults(defineProps<{ open: boolean; name: string; contentKey?: string; short?: boolean; wide?: boolean }>(), { contentKey: '' })
const emit = defineEmits<{ close: [] }>()

const dialog = useTemplateRef<HTMLDialogElement>('dialog')

/** O conteúdo só sai depois que a folha acabou de descer; senão ela fecharia vazia. */
const filled = ref(props.open)
let emptying: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.open,
  (open) => {
    clearTimeout(emptying)
    if (open) filled.value = true
    else emptying = setTimeout(() => (filled.value = false), 450)
  },
)
onBeforeUnmount(() => clearTimeout(emptying))

const sync = () => {
  const element = dialog.value
  if (!element) return
  if (props.open && !element.open) {
    element.showModal()
    openedAt = performance.now()
  }
  if (!props.open && element.open) element.close()
  if (props.open) element.scrollTop = 0
}
onMounted(sync)
watch(() => [props.open, props.contentKey], sync, { flush: 'post' })

/** Esc fecha pelo navegador; avisa quem abriu. */
const onClose = () => props.open && emit('close')

/** O toque que abriu a folha ainda pode chegar ao fundo dela: só fecha um toque novo, começado ali. */
let openedAt = 0
let pressedOutside = false
const onBackdrop = () => pressedOutside && performance.now() - openedAt > 400 && emit('close')

let pointer: { id: number; y: number; at: number; moved: number } | null = null
function onPointerDown(event: PointerEvent) {
  const element = dialog.value
  pressedOutside = event.target === element
  if (
    !element ||
    innerWidth > 600 ||
    element.scrollTop > 0 ||
    !(event.target as Element).closest('.fcab') ||
    (event.target as Element).closest('button, a, input')
  )
    return
  pointer = { id: event.pointerId, y: event.clientY, at: performance.now(), moved: 0 }
}
function onPointerMove(event: PointerEvent) {
  const element = dialog.value
  if (!pointer || !element || event.pointerId !== pointer.id) return
  pointer.moved = event.clientY - pointer.y
  if (Math.abs(pointer.moved) < 7) return
  element.setPointerCapture(pointer.id)
  element.style.transition = 'none'
  element.style.transform = `translateY(${pointer.moved > 0 ? pointer.moved : pointer.moved / 6}px)`
}
function onPointerEnd() {
  const element = dialog.value
  if (!pointer || !element) return
  const { moved, at } = pointer
  const speed = moved / (performance.now() - at)
  pointer = null
  element.style.transition = ''
  if (moved > 120 || (moved > 30 && speed > 0.55)) emit('close')
  element.style.transform = ''
}
</script>

<template>
  <dialog
    ref="dialog"
    class="folha"
    :class="{ curta: short, larga: wide }"
    :aria-labelledby="`${name}-title`"
    @close="onClose"
    @click.self="onBackdrop"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
  >
    <slot v-if="filled" />
  </dialog>
</template>
