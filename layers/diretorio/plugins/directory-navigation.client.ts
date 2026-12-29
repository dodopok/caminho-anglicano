import { prefersStill } from '../lib/motion'
import type { Lang } from '../lib/types'

const LANGUAGES: Record<string, Lang> = { igrejas: 'pt', churches: 'en' }
const languageOf = (path: string) => LANGUAGES[path.split('/')[1] ?? '']

/** Sem novidade na tela por mais que isto, a página atual esmaece enquanto a próxima carrega. */
const PATIENCE = 150

/**
 * Troca de tela dentro do diretório. Os dados chegam antes, para a tela não congelar; depois
 * o navegador funde uma página na outra, com a moldura parada e o quadro do quiz crescendo.
 * O resto do site navega como sempre.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  let arrive: (() => void) | undefined
  let moved = false
  /** No iPhone, voltar arrastando já traz a animação do próprio navegador. */
  let animatedByBrowser = false
  let skip = false
  addEventListener('popstate', (event) => {
    animatedByBrowser = event.hasUAVisualTransition ?? false
    setTimeout(() => (animatedByBrowser = false))
  })
  router.beforeEach(() => {
    skip = animatedByBrowser
  })

  const waiting = (value: boolean) => document.documentElement.classList.toggle('dir-waiting', value)

  router.beforeResolve(async (to, from) => {
    const lang = languageOf(to.path)
    if (!lang || !languageOf(from.path) || !from.matched.length || to.path === from.path) return
    moved = true

    const segments = [to.params.rota ?? []].flat().filter(Boolean)
    const slow = setTimeout(() => waiting(true), PATIENCE)
    // Se falhar, a própria página pede de novo e mostra o erro.
    await fetchDirectoryPage(lang, segments).catch(() => null)
    clearTimeout(slow)
    waiting(false)

    if (skip || !document.startViewTransition || prefersStill()) return
    arrive?.()
    const arrived = new Promise<void>((resolve) => (arrive = resolve))
    await new Promise<void>((leave) => {
      const transition = document.startViewTransition(() => {
        leave()
        return arrived
      })
      for (const step of [transition.ready, transition.updateCallbackDone, transition.finished]) step.catch(() => {})
    })
  })

  const finish = () => {
    if (!arrive) return
    // A rolagem muda antes da foto da tela nova; o Nuxt só a mudaria depois, com um salto.
    const { left = 0, top = 0 } = (history.state?.scroll as ScrollToOptions | null) ?? {}
    scrollTo({ left, top, behavior: 'instant' })
    arrive()
    arrive = undefined
  }
  nuxtApp.hook('page:finish', () => {
    // Quem usa teclado ou leitor de tela recomeça na página nova, não no botão que sumiu.
    if (moved && document.activeElement === document.body) document.getElementById('app')?.focus({ preventScroll: true })
    moved = false
    finish()
  })
  nuxtApp.hook('vue:error', finish)
  router.onError(finish)
  router.afterEach((_to, _from, failure) => {
    if (failure) finish()
  })
})
