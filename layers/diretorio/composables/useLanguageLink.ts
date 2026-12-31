import { sameSite, type Sites } from '../lib/languages'
import type { Lang } from '../lib/types'

/** A mesma página em outra língua: link interno quando as duas estão no mesmo domínio. */
export function useLanguageLink() {
  const { lang, page, paths } = useDirectory()
  const route = useRoute()
  const sites = useRuntimeConfig().public.directorySites as Sites
  return (code: Lang) => {
    const query = page.value.route.view === 'search' ? route.fullPath.split('?')[1] : ''
    return (sameSite(sites, code, lang) ? '' : sites[code]) + paths.value[code] + (query ? `?${query}` : '')
  }
}
