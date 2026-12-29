<script setup lang="ts">
import type { Item } from '../lib/directory'

const props = defineProps<{ item: Item }>()
const { t, saved, toggleSaved } = useDirectory()

const isSaved = computed(() => saved.value.has(props.item.key))
const beat = ref(false)

function toggle() {
  toggleSaved(props.item)
  beat.value = isSaved.value
}
</script>

<template>
  <button type="button" class="cor" :class="{ bat: beat }" :aria-pressed="isSaved" :aria-label="`${t.common.save}: ${item.name}`" @click="toggle">
    <DirIcon name="heart" />
  </button>
</template>
