import type { NuxtApp } from '#app'
import type { RouteLocationNormalized, Router } from 'vue-router'
import { enterScreen, prefersStill } from '../lib/motion'
import { isEntry } from '../lib/entry'
import { DEFAULT_COUNTRY, languageOf, pathFor } from '../lib/routes'

/** Sem novidade na tela por mais que isto, a página atual esmaece enquanto a próxima carrega. */
const PATIENCE = 200

/** Espera o navegador desenhar o que já mudou (a aba acesa) antes do trabalho pesado. */
const painted = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 50)
    requestAnimationFrame(() => setTimeout(resolve))
  })

/**
 * Troca de tela dentro do diretório. A aba responde no toque, os dados vêm do aparelho
 * sempre que já chegaram, e só o conteúdo troca. A foto de tela inteira do navegador fica
 * para o quadro do quiz, que cresce: no iPhone ela congela a tela por um instante.
 *
 * Quem liga isto à navegação é `plugins/directory-navigation.client.ts`, e só quando alguém
 * entra no diretório: as outras páginas do site não baixam este código.
 */
export function createDirectoryNavigation(nuxtApp: NuxtApp, router: Router) {
  const { heading, morph } = useDirectoryFrame()
  let arrive: (() => void) | undefined
  let moved = false
  let turn = 0
  /** No iPhone, voltar arrastando já traz a animação do próprio navegador. */
  let animatedByBrowser = false
  let still = false
  addEventListener('popstate', (event) => {
    animatedByBrowser = event.hasUAVisualTransition ?? false
    setTimeout(() => (animatedByBrowser = false))
  })

  const waiting = (value: boolean) => document.documentElement.classList.toggle('dir-waiting', value)
  const inside = (to: string, from: string) => Boolean(languageOf(to) && languageOf(from) && to !== from)

  /** Do portal para a busca, sem recarregar: a entrada também vai ao país da pessoa. */
  const enter = async (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
    if (!isEntry(to.path) || !from.matched.length || languageOf(from.path)) return
    const lang = languageOf(to.path)!
    const code = deviceStorage.read<string | null>('country', null) ?? countryFromTimezone(lang)
    if (code === DEFAULT_COUNTRY[lang]) return
    const country = (await loadCountries().catch(() => [])).find((entry) => entry.code === code)
    if (country) return { path: pathFor({ view: 'home' }, country, lang), query: to.query, replace: true }
  }

  /** A aba acende no toque, antes de a tela chegar. */
  const head = (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
    still = animatedByBrowser
    if (from.matched.length && inside(to.path, from.path)) heading.value = to.path
  }

  const resolve = async (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
    const lang = languageOf(to.path)
    if (!lang || !from.matched.length || !inside(to.path, from.path)) return
    const current = ++turn
    moved = true

    const slow = setTimeout(() => waiting(true), PATIENCE)
    // Se falhar, a própria página pede de novo e mostra o erro.
    const response = await fetchDirectoryPage(lang, directorySegments(to.params.rota)).catch(() => null)
    clearTimeout(slow)
    if (current !== turn) return
    waiting(false)
    if (response) {
      const address = rightAddress(response, lang, to.path)
      if (address) return { path: address, query: to.query, hash: to.hash, replace: true }
      deliverPage(to.path, response)
    }
    await painted()

    if (!morph.value || still || !document.startViewTransition || prefersStill()) return
    arrive?.()
    const arrived = new Promise<void>((resolve) => (arrive = resolve))
    await new Promise<void>((leave) => {
      const transition = document.startViewTransition(() => {
        leave()
        return arrived
      })
      for (const step of [transition.ready, transition.updateCallbackDone, transition.finished]) step.catch(() => {})
    })
  }

  const settle = () => {
    waiting(false)
    heading.value = null
    morph.value = false
    moved = false
    arrive?.()
    arrive = undefined
  }
  const arrived = () => {
    if (!moved) return
    // A rolagem muda junto com a tela; o Nuxt só a mudaria um quadro depois, com um salto.
    const { left = 0, top = 0 } = (history.state?.scroll as ScrollToOptions | null) ?? {}
    scrollTo({ left, top, behavior: 'instant' })
    const app = document.getElementById('app')
    // Quem usa teclado ou leitor de tela recomeça na página nova, não no botão que sumiu.
    if (document.activeElement === document.body) app?.focus({ preventScroll: true })
    if (app && !arrive && !still) enterScreen(app, !top)
    settle()
  }
  nuxtApp.hook('page:loading:end', arrived)
  nuxtApp.hook('vue:error', settle)
  router.onError(settle)
  router.afterEach((_to, _from, failure) => {
    if (failure) settle()
  })

  return { enter, head, resolve, warm: warmDirectoryPage }
}
