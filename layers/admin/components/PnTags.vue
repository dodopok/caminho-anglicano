<script setup lang="ts">
/** Lista de nomes: escreve e aperta Enter; ou escolhe de uma lista pronta (`options`). */
const values = defineModel<string[]>({ required: true })
const props = defineProps<{ label: string, placeholder?: string, options?: Array<{ value: string, label: string }>, labelOf?: (value: string) => string }>()
const typed = ref('')
const textOf = (value: string) => props.labelOf?.(value) ?? props.options?.find((option) => option.value === value)?.label ?? value
const left = computed(() => props.options?.filter((option) => !values.value.includes(option.value)) ?? [])
function add(text: string) {
  const news = text.split(/[\n;]/).map((part) => part.trim()).filter((part) => part && !values.value.includes(part))
  if (news.length) values.value = [...values.value, ...news]
  typed.value = ''
}
const remove = (value: string) => (values.value = values.value.filter((other) => other !== value))
function pick(event: Event) {
  const select = event.target as HTMLSelectElement
  add(select.value)
  select.value = ''
}
function onBackspace() {
  const last = values.value.at(-1)
  if (typed.value || !last) return
  typed.value = last
  remove(last)
}
</script>

<template>
  <div class="pn-field">
    <span>{{ label }}</span>
    <div class="pn-tags">
      <TransitionGroup name="pn-row"><span v-for="value in values" :key="value" class="pn-tag">{{ textOf(value) }}<button type="button" :aria-label="`Tirar ${textOf(value)}`" @click="remove(value)"><PnIcon name="close" /></button></span></TransitionGroup>
      <select v-if="options" :aria-label="`Somar em ${label}`" @change="pick"><option value="">{{ placeholder ?? 'Escolher' }}</option><option v-for="option in left" :key="option.value" :value="option.value">{{ option.label }}</option></select>
      <input v-else v-model="typed" :aria-label="label" :placeholder="values.length ? 'Mais um nome' : placeholder" enterkeyhint="done" @keydown.enter.prevent="add(typed)" @keydown.backspace="onBackspace" @blur="add(typed)" />
    </div>
  </div>
</template>
