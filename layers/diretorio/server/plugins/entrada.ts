import { entryScript, isEntry } from '../../lib/entry'
import { languageOf } from '../../lib/routes'
import type { Lang } from '../../lib/types'

/** Põe no começo de `/igrejas` e `/churches` o passo que leva ao país da pessoa. */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('render:html', async (html, { event }) => {
    const path = event.path.split('?')[0]!
    if (!isEntry(path)) return
    const lang = languageOf(path)!
    const sites = useRuntimeConfig(event).public.directorySites as Record<Lang, string>
    const countries = await getCountries().catch(() => [])
    html.head.unshift(`<script>${entryScript(countries, lang, sites[lang === 'pt' ? 'en' : 'pt'])}</script>`)
  })
})
