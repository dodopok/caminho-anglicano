import { track } from '@vercel/analytics'

/**
 * Conta o clique num convite do Ordo: de que tela veio (`screen`, o mesmo nome da `utm_medium`) e para
 * onde foi: a oração no navegador, uma das lojas ou o site do app. Vai para as estatísticas da Vercel
 * como `ordo_click`, sem dados da pessoa.
 */
export const trackOrdoClick = (screen: string, target: 'web' | 'ios' | 'android' | 'site') => track('ordo_click', { screen, target })
