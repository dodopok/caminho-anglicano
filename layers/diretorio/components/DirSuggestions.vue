<script setup lang="ts">
import { splitMatch } from '../lib/normalize'
import type { Suggestion, SuggestionGroup } from '../lib/suggestions'

/** Lista de sugestões, em grupos com título. */
const props = defineProps<{ id: string; groups: SuggestionGroup[]; active: number; label: string }>()
const emit = defineEmits<{ choose: [suggestion: Suggestion]; clearRecent: [] }>()
const { t } = useDirectory()

/** Numeração corrida das opções, para o teclado passar de um grupo a outro. */
const numbered = computed(() => {
  let index = 0
  return props.groups
    .filter((group) => group.items.length)
    .map((group) => ({ ...group, items: group.items.map((item) => ({ item, index: index++, parts: splitMatch(item.label, item.typed ?? '') })) }))
})
</script>

<template>
  <div :id="id" class="sg" role="listbox" :aria-label="label">
    <slot />
    <div v-for="(group, position) in numbered" :key="`${group.title}${position}`" role="group" :aria-label="group.title || undefined">
      <h3 v-if="group.title">
        {{ group.title }}<button v-if="group.recent" type="button" class="apg" @click.stop="emit('clearRecent')">{{ t.search.clearRecent }}</button>
      </h3>
      <div
        v-for="{ item, index, parts } in group.items"
        :id="`${id}-${index}`"
        :key="index"
        role="option"
        :class="{ dq: item.strong }"
        :aria-selected="index === active"
        @click="emit('choose', item)"
      >
        <span class="qi"><DirIcon :name="item.icon" /></span>
        <span class="qt">
          <b
            >{{ parts[0] }}<mark v-if="parts[1]">{{ parts[1] }}</mark
            >{{ parts[2] }}</b
          >
          <small v-if="item.hint">{{ item.hint }}</small>
        </span>
        <em v-if="item.count">{{ item.count }}</em>
        <DirIcon v-else name="next" />
      </div>
    </div>
  </div>
</template>
