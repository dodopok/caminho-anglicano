import type { PanelCountry } from '../../../../lib/types'

/** O que se pode escolher num país: estados, jurisdições, dioceses e livros. */
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase() ?? ''
  const country = /^[A-Z]{2,3}$/.test(code) ? await callPanel<PanelCountry | null>('directory_panel_country', { p_code: code }) : null
  if (!country?.country) throw createError({ statusCode: 404, message: 'País não encontrado.' })
  return country
})
