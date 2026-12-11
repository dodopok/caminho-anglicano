import { buildSearchIndex } from '../../../lib/search'

// Uma chave ISR compartilhada, em vez de repetir o grafo no HTML de cada ficha.
export default defineEventHandler(async () => {
  const { graph } = await useEpiscopado()
  return buildSearchIndex(graph.nodes)
})
