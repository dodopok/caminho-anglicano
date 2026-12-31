import type { RouteLocationNormalized } from 'vue-router'

/** `/igrejas`, `/churches` e `/iglesias`, sem trazer para cá as rotas do diretório. */
const inDirectory = (path: string) => /^\/(igrejas|churches|iglesias)(\/|$)/.test(path)

/**
 * Liga a troca de telas do diretório (`client/navigation.ts`) à navegação do site. Um plugin
 * roda em todas as páginas; por isso este só baixa o código do diretório quando alguém entra
 * nele, e o portal e o glossário ficam sem esse peso.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const router = useRouter()
  type Navigation = ReturnType<typeof import('../client/navigation').createDirectoryNavigation>
  let ready: Navigation | undefined
  let loading: Promise<Navigation> | undefined
  const load = () =>
    (loading ??= import('../client/navigation').then(({ createDirectoryNavigation }) => {
      void nuxtApp.runWithContext(() => {
        ready = createDirectoryNavigation(useNuxtApp(), router)
      })
      return ready!
    }))

  // O dedo encosta uns 100 ms antes do clique: já dá para pedir a página.
  addEventListener(
    'pointerdown',
    (event) => {
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (anchor?.origin !== location.origin || anchor.target || !inDirectory(anchor.pathname)) return
      void load().then(({ warm }) => warm(anchor.pathname))
    },
    { capture: true, passive: true },
  )

  /** Só a troca de uma tela para outra; quem chega direto numa página não espera por este código. */
  const moving = (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
    if (!inDirectory(to.path)) return false
    if (!from.matched.length) void load()
    return from.matched.length > 0
  }
  router.beforeEach(async (to, from) => {
    if (moving(to, from)) return (ready ?? (await load())).enter(to, from)
  })
  // Dentro do diretório o código já chegou, e a aba acende no mesmo toque.
  router.beforeEach((to, from) => void (inDirectory(to.path) && ready?.head(to, from)))
  router.beforeResolve(async (to, from) => {
    if (moving(to, from)) return (ready ?? (await load())).resolve(to, from)
  })
})
