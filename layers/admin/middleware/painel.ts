/** Sem uma entrada válida, o painel leva ao login e volta depois para a página pedida. */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  const login = `${PANEL_PATH}/login`
  const { confirm } = usePanelAuth()
  const entry = await confirm()
  if (to.path === login) return entry.ok ? navigateTo(PANEL_PATH) : undefined
  // Sem internet, a página abre e diz que não conseguiu ler, em vez de pedir a senha outra vez.
  if (!entry.ok && entry.reason !== 'offline') return navigateTo({ path: login, query: to.path === PANEL_PATH ? {} : { volta: to.fullPath } })
})
