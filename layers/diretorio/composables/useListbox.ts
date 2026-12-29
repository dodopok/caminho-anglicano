import type { Suggestion, SuggestionGroup } from '../lib/suggestions'

/** Teclado e leitor de tela de uma lista de sugestões (combobox com listbox). */
export function useListbox(groups: Ref<SuggestionGroup[]>, id: string, choose: (suggestion: Suggestion) => void) {
  const active = ref(-1)
  const options = computed(() => groups.value.flatMap((group) => group.items))
  watch(groups, () => (active.value = -1))

  const onArrows = (event: KeyboardEvent) => {
    const total = options.value.length
    if (!total || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + total + (active.value < 0 && event.key === 'ArrowUp' ? 1 : 0)) % total
    void nextTick(() => document.getElementById(`${id}-${active.value}`)?.scrollIntoView({ block: 'nearest' }))
  }
  const chooseActive = () => {
    const suggestion = options.value[active.value]
    if (suggestion) choose(suggestion)
    return Boolean(suggestion)
  }
  return { active, options, onArrows, chooseActive, activeId: computed(() => (active.value < 0 ? undefined : `${id}-${active.value}`)) }
}
