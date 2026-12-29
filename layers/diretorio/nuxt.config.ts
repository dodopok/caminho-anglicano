import { fileURLToPath } from 'node:url'
import type { NuxtPage } from 'nuxt/schema'

/**
 * Diretório mundial de igrejas anglicanas: `/igrejas` em português e `/churches` em
 * inglês, com a mesma busca e os mesmos dados (docs/DIRETORIO.md).
 */
export default defineNuxtConfig({
  runtimeConfig: {
    /** Mostra os perfis de jurisdições que ainda não foram conferidos. Só na prévia. */
    directoryDrafts: process.env.VERCEL_ENV !== 'production',
    public: {
      /** Endereço de cada idioma. O inglês passa para findanglican.com quando o domínio existir. */
      directorySites: {
        pt: 'https://caminhoanglicano.com.br',
        en: 'https://caminhoanglicano.com.br',
      },
    },
  },

  routeRules: {
    // `isr`, e não `swr`, pelo mesmo motivo de layers/localizador/nuxt.config.ts.
    // O cache da borda ignora a query: por isso nenhuma destas rotas depende dela.
    '/igrejas': { isr: 3600, prerender: false },
    '/churches': { isr: 3600, prerender: false },
    '/churches/**': { isr: 3600, prerender: false },
    '/api/diretorio/**': { isr: 600 },
    '/sitemap-diretorio.xml': { isr: 3600 },
    '/sitemap-diretorio/**': { isr: 3600 },
  },

  hooks: {
    // Cópias feitas no build por scripts/sincronizar.ts; sem elas, o site lê do banco. A
    // configuração de uma camada é lida mais de uma vez, e a pasta só pode entrar uma.
    'nitro:config'(config) {
      const assets = (config.serverAssets ??= [])
      if (assets.some((asset) => asset.baseName === 'diretorio')) return
      assets.push({ baseName: 'diretorio', dir: fileURLToPath(new URL('./server/snapshots', import.meta.url)) })
    },
    // As páginas antigas de /igrejas e o /localizador ficam no repositório, mas quem
    // responde agora é o diretório; `/localizador` redireciona em
    // server/routes/localizador.get.ts. Para voltar atrás, basta tirar esta camada do
    // `extends` em nuxt.config.ts.
    'pages:extend'(pages: NuxtPage[]) {
      const old = pages.filter((page) => /\/layers\/localizador\/pages\/(igrejas\/|localizador\.vue$)/.test(page.file ?? ''))
      for (const page of old) pages.splice(pages.indexOf(page), 1)
    },
  },
})
