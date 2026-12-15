import type { GraphNode } from '../lib/graph'

/** Índice leve, compartilhado no cliente; nunca serializado no HTML das fichas. */
export function useEpiscopadoSearchIndex() {
  const { data, status, execute } = useFetch<GraphNode[]>('/api/episcopado/indice-busca', {
    key: 'episcopado-indice-busca',
    server: false,
    immediate: false,
    deep: false,
    dedupe: 'defer'
  })

  function load() {
    if (import.meta.client && !data.value && status.value !== 'pending') return execute()
  }

  return { data, status, load }
}
