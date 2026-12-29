// https://nuxt.com/docs/api/configuration/nuxt-config
import { locPdfRedirectRoutes } from './layers/locs/data/pdf-redirects'

export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },

  // Layers do projeto
  extends: [
    './layers/base',
    './layers/localizador',
    './layers/locs',
    './layers/glossario',
    './layers/dashboard',
    './layers/admin',
    './layers/doacoes',
    './layers/ordo',
    './layers/episcopado',
    './layers/diretorio'
  ],

  // O vue-tsc não roda mais dentro do `nuxt build` (custava ~40 s por deploy e
  // deixava o `nuxt dev` mais lento); o typecheck é o `pnpm typecheck`.
  typescript: {
    strict: true,
    typeCheck: false
  },

  modules: ['@nuxt/eslint', '@nuxtjs/tailwindcss', '@nuxtjs/sitemap'],

  // Configuração do Tailwind
  tailwindcss: {
    cssPath: '~/assets/css/tailwind.css',
    configPath: 'tailwind.config',
    exposeConfig: false,
    viewer: true,
  },

  // Configuração do Sitemap para SEO
  site: {
    url: 'https://caminhoanglicano.com.br'
  },

  sitemap: {
    exclude: [
      '/admin/**',
      '/dashboard/**',
      '/portal-do-douglas/**',
      '/portal-do-ordo/**',
      // Rede do Episcopado Histórico: beta escondido (ver docs/EPISCOPADO.md)
      '/episcopado',
      '/episcopado/**'
    ],
    // Igrejas, jurisdições, dioceses e lugares ficam em /sitemap-diretorio.xml, montado
    // na hora do pedido (layers/diretorio/server/routes); este aqui sai do build.
    urls: async () => {
      // Importar dinamicamente os termos do glossário
      const { glossaryTerms } = await import('./layers/glossario/data/terms')

      // Criar URLs para cada termo do glossário
      const glossaryRoutes = glossaryTerms.map(term => ({
        loc: `/glossario/${term.id}`,
        lastmod: new Date(),
        changefreq: 'monthly' as const,
        priority: 0.7 as const
      }))

      // Rotas principais com maior prioridade
      const mainRoutes = [
        { loc: '/', lastmod: new Date(), changefreq: 'weekly' as const, priority: 1 as const },
        { loc: '/glossario', lastmod: new Date(), changefreq: 'weekly' as const, priority: 0.9 as const },
        { loc: '/localizador', lastmod: new Date(), changefreq: 'daily' as const, priority: 0.9 as const }
      ]

      return [...mainRoutes, ...glossaryRoutes]
    }
  },


  app: {
    head: {
      htmlAttrs: {
        lang: 'pt-BR'
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'format-detection', content: 'telephone=no' },
        // PWA meta tags
        { name: 'theme-color', content: '#8B4513' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'Caminho Anglicano' }
      ],
      link: [
        // Favicon - Google Search requer mínimo 48x48
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48x48.png' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/android-chrome-192x192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        // Web App Manifest
        { rel: 'manifest', href: '/site.webmanifest' },
        // Preconnect para Google Fonts
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap' }
      ]
    }
  },

  // Sem sourcemaps no build de produção (o padrão do Nuxt gera os do servidor):
  // o deploy fica mais rápido e nada muda para quem visita o site. O dev segue igual.
  $production: {
    sourcemap: { server: false, client: false }
  },

  // Otimizações de build para CSS
  vite: {
    css: {
      devSourcemap: false
    }
  },

  // Configuração do Nitro para deploy na Vercel
  nitro: {
    preset: 'vercel',
    // PDFs dos LOCs que foram para a API do Ordo: redirecionam antes de a
    // Vercel servir o arquivo de public/ (ver layers/locs/data/pdf-redirects.ts).
    vercel: {
      config: {
        routes: locPdfRedirectRoutes()
      }
    },
    prerender: {
      crawlLinks: true,
      routes: ['/glossario']
    },
    routeRules: {
      // Universal Links do app do Episcopado: o arquivo precisa sair como JSON, sem extensão.
      '/.well-known/apple-app-site-association': {
        headers: { 'content-type': 'application/json' }
      },
      '/locs/**': {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type'
        }
      }
    }
  },

  // Hooks para gerar rotas do glossário estaticamente
  hooks: {
    async 'nitro:config'(nitroConfig) {
      // Importar dinamicamente os termos do glossário
      const { glossaryTerms } = await import('./layers/glossario/data/terms')

      // Adicionar todas as rotas dos termos ao prerender
      const glossaryRoutes = glossaryTerms.map(term => `/glossario/${term.id}`)

      if (!nitroConfig.prerender) {
        nitroConfig.prerender = { routes: [] }
      }
      if (!nitroConfig.prerender.routes) {
        nitroConfig.prerender.routes = []
      }

      nitroConfig.prerender.routes.push(...glossaryRoutes)
    }
  },

  runtimeConfig: {
    // Chaves privadas do servidor
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY,
    adminEmail: process.env.ADMIN_EMAIL,
    geoapifyApiKey: process.env.GEOAPIFY_API_KEY,
    googleMapsServerApiKey: process.env.GOOGLE_MAPS_SERVER_API_KEY,
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID,
    abacatepayApiKey: process.env.ABACATEPAY_API_KEY,
    // Rede do Episcopado: sugestões de correção viram issues no GitHub (ver docs/EPISCOPADO-API.md)
    episcopadoGithubToken: process.env.EPISCOPADO_GITHUB_TOKEN,
    episcopadoGithubRepo: process.env.EPISCOPADO_GITHUB_REPO,
    // Pergunte à Rede (docs/EPISCOPADO-PERGUNTE.md): sem a chave, o endpoint responde 503
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    episcopadoPerguntaModel: process.env.EPISCOPADO_PERGUNTA_MODEL,
    episcopadoPerguntaEffort: process.env.EPISCOPADO_PERGUNTA_EFFORT,
    episcopadoPerguntaThinking: process.env.EPISCOPADO_PERGUNTA_THINKING,
    episcopadoIpSalt: process.env.EPISCOPADO_IP_SALT,

    public: {
      siteUrl: 'https://caminhoanglicano.com.br',
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY,
      googleMapsApiKey: process.env.NUXT_PUBLIC_GOOGLE_MAPS_API_KEY
    }
  }
})
