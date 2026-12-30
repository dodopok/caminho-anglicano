export default defineNuxtConfig({
  // Layer do localizador de igrejas
  //
  // `isr`, e não `swr`: no preset da Vercel, `swr: 3600` vira cache sem prazo, e uma
  // igreja corrigida no painel só mudava no site no deploy seguinte.
  routeRules: {
    // IMPORTANTE: /api/churches aceita filtros por query string (search, city,
    // ids) e por isso NÃO pode ser cacheado. O cache de borda é chaveado pelo
    // caminho, então todas as variações passariam a receber a lista completa.
    // Filtros que precisam de cache têm rotas próprias baseadas em path:
    '/api/churches/state/**': { isr: 3600 }, // Cache de 1 hora - por estado
    '/api/churches/jurisdiction/**': { isr: 3600 }, // Cache de 1 hora - por jurisdição
    '/api/churches/slug/**': { isr: 3600 }, // Cache de 1 hora - busca por slug
    '/api/churches/locations': { isr: 3600 }, // Cache de 1 hora - diretório de localidades
    '/api/jurisdictions': { isr: 3600 }, // Cache de 1 hora
    // Páginas de igrejas, jurisdições e localidades: montadas no servidor e guardadas
    // por 7 dias, com revalidação das fichas pelo painel. Sem prerender: uma página gerada no build ficaria com os dados
    // daquele dia até o próximo deploy, mesmo depois de uma correção.
    '/igrejas/**': { isr: 604800, prerender: false },
    '/sitemap-igrejas.xml': { isr: 86400 }
  },

  // Nitro config for prerendering
  nitro: {
    prerender: {
      crawlLinks: true,
      routes: []
    }
  }
})
