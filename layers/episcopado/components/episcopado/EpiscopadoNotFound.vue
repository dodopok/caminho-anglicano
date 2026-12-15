<template>
  <main class="mx-auto w-full max-w-2xl flex-1 px-4 py-16 text-center">
    <p class="ep-eyebrow">{{ kind }}</p>
    <h1 class="mt-2 font-ep-serif text-4xl font-semibold text-ep-ink">Não encontramos “{{ id }}”</h1>
    <p class="mt-3 text-ep-body">
      Pode ser um link antigo ou um registro que ainda não entrou na base. Tente buscar pelo nome:
    </p>
    <div class="mx-auto mt-6 max-w-md text-left" @focusin="load">
      <EpiscopadoSearch :nodes="nodes" :loading="status === 'pending'" :load-error="status === 'error'" size="lg" placeholder="Buscar pelo nome…" @select="(n) => navigateTo(nodeRoute(n.id))" />
    </div>
    <div v-if="suggestions.length" class="mt-6 text-left">
      <p class="text-sm font-medium text-ep-ink-3">Talvez você procure:</p>
      <ul class="mt-2 space-y-1">
        <li v-for="s in suggestions" :key="s.id">
          <NuxtLink :to="nodeRoute(s.id)" class="ep-link">{{ s.label }}</NuxtLink>
        </li>
      </ul>
    </div>
    <div class="mt-8 flex flex-wrap justify-center gap-2">
      <NuxtLink to="/episcopado" class="ep-btn ep-btn-primary">Ir ao explorador</NuxtLink>
      <NuxtLink to="/episcopado/fontes" class="ep-btn ep-btn-secondary">Ver as fontes</NuxtLink>
    </div>
  </main>
</template>

<script setup lang="ts">
import { searchNodes } from '../../lib/search'
import { nodeRoute } from '../../lib/style'

/** Estado "não encontrado" das fichas, com busca e sugestões parecidas com o id pedido. */
const props = defineProps<{ id: string; kind: string; only?: 'person' | 'jurisdiction' }>()
const { data: index, status, load } = useEpiscopadoSearchIndex()
const nodes = computed(() => index.value ?? [])
onMounted(() => { void load() })

const suggestions = computed(() => {
  const query = props.id.replace(/-/g, ' ')
  return searchNodes(nodes.value.filter((n) => !props.only || n.kind === props.only), query, 5).map((r) => r.node)
})
</script>
