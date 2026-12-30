import type { PanelChurch } from '../../../lib/types'
import { refreshBody } from '../../utils/panelSchemas'

/** Permite repetir uma revalidação que falhou sem gravar a correção de novo. */
export default defineEventHandler(async (event) => {
  const { country, slug } = await bodyOf(event, refreshBody)
  const church = await callPanel<PanelChurch | null>('directory_panel_church', { p_slug: slug })
  if (!church || church.country !== country) throw createError({ statusCode: 404, message: 'Não encontrei esta igreja.' })
  return refreshChurch(event, church)
})
