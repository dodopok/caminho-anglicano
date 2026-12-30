import { markBody } from '../../../utils/panelSchemas'

/** Resolve ou descarta sem mudar nenhuma igreja. */
export default defineEventHandler(async (event) => {
  const { items, status, note } = await bodyOf(event, markBody)
  return callPanel<{ events: number[] }>('directory_panel_mark', { p_items: items, p_status: status, p_note: note, p_actor: await requireAdmin(event) })
})
