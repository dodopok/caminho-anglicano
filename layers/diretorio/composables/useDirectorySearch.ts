import type { ShallowRef } from 'vue'
import type { Filters, Result } from '../lib/search'

export interface DirectorySearch {
  filters: ShallowRef<Filters>
  results: ShallowRef<Result[]>
  /** Muda os filtros, a lista e o endereço de uma vez. */
  apply: (change: (next: Filters) => void) => void
}

/** Busca aberta na página, que a folha de filtros também usa. */
const current = shallowRef<DirectorySearch | null>(null)

export function shareDirectorySearch(search: DirectorySearch) {
  onMounted(() => (current.value = search))
  onBeforeUnmount(() => (current.value = current.value === search ? null : current.value))
}

export function useDirectorySearch(): DirectorySearch {
  if (!current.value) throw new Error('A folha de filtros só abre na página de busca')
  return current.value
}
