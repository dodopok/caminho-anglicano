import type { Saved } from '../../../../lib/types'
import { saveBody } from '../../../utils/panelSchemas'

export default defineEventHandler(async (event) => {
  const { id, previousOrganization, patch, answers, reset, inbox, note } = await bodyOf(event, saveBody)
  const saved = await callPanel<Saved>('directory_panel_save', {
    p_church: id, p_patch: patch, p_answers: answers, p_reset: reset, p_inbox: inbox, p_note: note, p_actor: await requireAdmin(event),
  })
  scheduleChurchRefresh(event, saved.church, previousOrganization)
  return saved
})
