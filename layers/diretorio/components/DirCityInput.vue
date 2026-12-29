<script setup lang="ts">
import { placeLabel } from '../lib/search'
import { citySuggestions, type Suggestion } from '../lib/suggestions'
import type { City } from '../lib/types'

/** Campo de cidade com sugestões, usado no quiz e no cadastro. */
const model = defineModel<string>({ default: '' })
const props = withDefaults(defineProps<{ id: string; label: string; placeholder?: string; invalid?: boolean; describedby?: string }>(), {
  placeholder: '',
  describedby: undefined,
})
const emit = defineEmits<{ choose: [city: City]; clear: [] }>()
const { t, lang, directory, cities, loadCities } = useDirectory()

const input = useTemplateRef<HTMLInputElement>('input')
const open = ref(false)
const groups = computed(() =>
  open.value && cities.value.length
    ? citySuggestions(model.value, { directory: directory.value, cities: cities.value, t, lang }).filter((group) => group.items.length)
    : [],
)
const { active, onArrows, chooseActive, activeId, options } = useListbox(groups, `${props.id}-list`, choose)

function choose({ action }: Suggestion) {
  if (action.type !== 'city') return
  model.value = placeLabel(action.city, lang)
  open.value = false
  input.value?.blur()
  emit('choose', action.city)
}
function onEnter(event: KeyboardEvent) {
  if (!open.value || !options.value.length) return
  event.preventDefault()
  if (!chooseActive()) choose(options.value[0]!)
}
function clear() {
  model.value = ''
  emit('clear')
  input.value?.focus()
}
const onBlur = () => setTimeout(() => (open.value = false), 150)
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="cx">
    <div class="cxf">
      <DirIcon name="pin" />
      <input
        :id="id"
        ref="input"
        v-model="model"
        type="text"
        enterkeyhint="search"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        role="combobox"
        :aria-expanded="groups.length > 0"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="activeId"
        aria-autocomplete="list"
        :aria-label="label"
        :aria-invalid="invalid || undefined"
        :aria-describedby="describedby"
        :placeholder="placeholder"
        @focus="loadCities()"
        @input="open = true"
        @blur="onBlur"
        @keydown.esc="open = false"
        @keydown.enter="onEnter"
        @keydown="onArrows"
      />
      <button v-if="model" type="button" class="x" :aria-label="t.filters.clear" @click="clear"><DirIcon name="close" /></button>
    </div>
    <DirSuggestions v-if="groups.length" :id="`${id}-list`" :groups="groups" :active="active" :label="label" @mousedown.prevent @choose="choose" />
  </div>
</template>
