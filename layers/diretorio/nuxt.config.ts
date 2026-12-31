import { fileURLToPath } from 'node:url'
import type { NuxtPage } from 'nuxt/schema'
import { domainRoutes } from './lib/entry'
import { refreshToken } from './lib/refresh'

const PT = 'https://caminhoanglicano.com.br'
/** Endereço de cada língua; o espanhol mora com o inglês. Nas prévias todas ficam no mesmo domínio, para testar as três. */
const WORLD = process.env.VERCEL_ENV === 'production' ? 'https://findanglican.com' : PT
const directorySites = { pt: PT, en: WORLD, es: WORLD }

/**
 * Diretório mundial de igrejas anglicanas: `/igrejas` em português, `/churches` em
 * inglês e `/iglesias` em espanhol, com a mesma busca e os mesmos dados (docs/DIRETORIO.md).
 */
export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      directorySites,
    },
  },

  nitro: {
    vercel: {
      config: {
        version: 3,
        // O tipo do Nitro não conhece `has` nem `status`, que a Vercel aceita (Build Output API, `routes`).
        routes: domainRoutes(directorySites) as never[],
        // Com ele o painel refaz a página de uma igreja logo depois de corrigi-la.
        ...(process.env.SUPABASE_SERVICE_KEY && { bypassToken: refreshToken(process.env.SUPABASE_SERVICE_KEY) }),
      },
    },
  },

  routeRules: {
    // `isr`, e não `swr`, pelo mesmo motivo de layers/localizador/nuxt.config.ts.
    // O cache da borda ignora a query: por isso nenhuma destas rotas depende dela.
    '/igrejas': { isr: 86400, prerender: false },
    '/churches': { isr: 86400, prerender: false },
    '/churches/**': { isr: 604800, prerender: false },
    '/iglesias': { isr: 86400, prerender: false },
    '/iglesias/**': { isr: 604800, prerender: false },
    '/api/diretorio/**': { isr: 600 },
    '/sitemap-diretorio.xml': { isr: 86400 },
    '/llms.txt': { isr: 86400 },
    '/sitemap-diretorio/**': { isr: 86400 },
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
