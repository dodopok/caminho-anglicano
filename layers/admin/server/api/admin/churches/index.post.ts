import type { Saved } from '../../../../lib/types'
import { createBody } from '../../../utils/panelSchemas'

export default defineEventHandler(async (event) => {
  const { country, data, answers, email, inbox, note } = await bodyOf(event, createBody)
  const saved = await callPanel<Saved>('directory_panel_create', {
    p_country: country, p_data: data, p_answers: answers, p_email: email, p_inbox: inbox, p_note: note, p_actor: await requireAdmin(event),
  })
  scheduleChurchRefresh(event, saved.church)
  return saved
})
