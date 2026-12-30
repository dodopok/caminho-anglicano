import type { Undone } from '../../../lib/types'
import { undoBody } from '../../utils/panelSchemas'

export default defineEventHandler(async (event) => {
  const body = await bodyOf(event, undoBody)
  return callPanel<Undone>('directory_panel_undo', { p_event: body.event, p_actor: await requireAdmin(event) })
})
