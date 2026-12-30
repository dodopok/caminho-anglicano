import type { Undone } from '../../../lib/types'
import { undoBody } from '../../utils/panelSchemas'

export default defineEventHandler(async (event) => {
  const body = await bodyOf(event, undoBody)
  const result = await callPanel<Undone>('directory_panel_undo', { p_event: body.event, p_actor: await requireAdmin(event) })
  if (result.church) {
    const previous = result.church.events.find((entry) => entry.id === body.event)?.changes.patch?.organization
    scheduleChurchRefresh(event, result.church, previous ?? undefined)
  }
  return result
})
