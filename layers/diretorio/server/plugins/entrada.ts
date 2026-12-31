import { entryScript, isEntry } from '../../lib/entry'
import { languageOf } from '../../lib/routes'
import type { Sites } from '../../lib/languages'

/** Põe no começo de `/igrejas`, `/churches` e `/iglesias` o passo que leva ao país da pessoa. */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('render:html', async (html, { event }) => {
    const path = event.path.split('?')[0]!
    if (!isEntry(path)) return
    const lang = languageOf(path)!
    const sites = useRuntimeConfig(event).public.directorySites as Sites
    const countries = await getCountries().catch(() => [])
    html.head.unshift(`<script>${entryScript(countries, lang, sites)}</script>`)
  })
})
