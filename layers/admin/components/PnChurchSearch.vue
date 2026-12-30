<script setup lang="ts">
import type { FoundChurch, SearchPage } from '../lib/types'

/** Acha uma igreja pelo nome, cidade ou endereço, enquanto a pessoa escreve. */
const props = withDefaults(defineProps<{ placeholder?: string, except?: string, autofocus?: boolean, start?: string }>(), { placeholder: 'Nome, cidade ou endereço', except: '', start: '' })
const emit = defineEmits<{ pick: [church: FoundChurch] }>()
const typed = ref(props.start)
const active = ref(0)
const { data, loading, problem, load } = usePanelData((signal) => (typed.value.trim().length < 2 ? Promise.resolve({ total: 0, items: [] }) : panelApi<SearchPage>('churches', { query: { q: typed.value.trim(), limit: 8 }, signal })))
const items = computed(() => (data.value?.items ?? []).filter((church) => church.id !== props.except))
let timer: ReturnType<typeof setTimeout>
watch(typed, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 220)
})
watch(items, () => (active.value = 0))
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
const input = useTemplateRef<HTMLInputElement>('input')
onMounted(() => props.autofocus && input.value?.focus())
function move(step: number) {
  if (items.value.length) active.value = (active.value + step + items.value.length) % items.value.length
}
const pick = () => items.value[active.value] && emit('pick', items.value[active.value]!)
const id = useId()
</script>

<template>
  <div class="pn-find">
    <div class="pn-searchbox">
      <PnIcon name="search" />
      <input ref="input" v-model="typed" type="search" role="combobox" :aria-expanded="items.length > 0" :aria-controls="id" :aria-activedescendant="items.length ? `${id}-${active}` : undefined" :placeholder="placeholder" aria-label="Buscar igreja" autocomplete="off" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.enter.prevent="pick" />
      <span v-if="loading && typed.trim().length > 1" class="pn-spin" />
    </div>
    <p v-if="problem" class="pn-warn">{{ problem }}</p>
    <p v-else-if="!loading && typed.trim().length > 1 && !items.length" class="mut pn-find-none">Nada com “{{ typed.trim() }}”.</p>
    <ul :id="id" role="listbox">
      <li v-for="(church, index) in items" :id="`${id}-${index}`" :key="church.id" role="option" :aria-selected="index === active" @pointermove="active = index" @click="emit('pick', church)">
        <span>{{ church.name }}<small>{{ [church.city, church.region, church.country].filter(Boolean).join(', ') }}</small></span>
        <em v-if="church.status !== 'open'" class="pn-pill">{{ church.status === 'unknown' ? 'fora do site' : 'fechada' }}</em>
        <PnIcon name="next" />
      </li>
    </ul>
  </div>
</template>
