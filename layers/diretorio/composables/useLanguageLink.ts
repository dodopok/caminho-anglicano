import type { Lang } from '../lib/types'

/** A mesma página na outra língua: link interno quando as duas estão no mesmo domínio. */
export function useLanguageLink() {
  const { lang, page, paths } = useDirectory()
  const route = useRoute()
  const sites = useRuntimeConfig().public.directorySites as Record<Lang, string>
  return (code: Lang) => {
    const query = page.value.route.view === 'search' ? route.fullPath.split('?')[1] : ''
    return (sites.pt === sites.en || code === lang ? '' : sites[code]) + paths.value[code] + (query ? `?${query}` : '')
  }
}
