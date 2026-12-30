import type { PanelChurch } from '../../../../lib/types'

export default defineEventHandler(async (event) => {
  const church = await callPanel<PanelChurch | null>('directory_panel_church', { p_slug: getRouterParam(event, 'slug') ?? '' })
  if (!church) throw createError({ statusCode: 404, message: 'Não encontrei esta igreja.' })
  return church
})
