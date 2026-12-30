const PANEL = '/portal-do-douglas'

export default defineNuxtConfig({
  compatibilityDate: '2024-04-03',

  routeRules: {
    // Só faz sentido depois de entrar, no navegador: o servidor não monta nada.
    // @ts-expect-error `ssr` é do Nuxt, e o tipo daqui só conhece as regras do Nitro.
    [`${PANEL}/**`]: { ssr: false, prerender: false, headers: { 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'private, no-cache' } },
    // Endereços do painel antigo e os que vão nas mensagens do Telegram.
    [`${PANEL}/submissions`]: { redirect: `${PANEL}/caixa?tipo=church` },
    [`${PANEL}/bulk-submissions`]: { redirect: `${PANEL}/caixa?tipo=report` },
    [`${PANEL}/churches`]: { redirect: `${PANEL}/igrejas` },
    [`${PANEL}/avisos/**`]: { redirect: `${PANEL}/caixa/**` },
    [`${PANEL}/cadastros/**`]: { redirect: `${PANEL}/caixa/**` },
  },

  hooks: {
    // As páginas moram em pages/admin, mas `/admin` não responde: o painel fica em /portal-do-douglas.
    'pages:extend'(pages) {
      const panel = pages.find((page) => page.path === '/admin')
      if (panel) panel.path = PANEL
    },
  },
})
