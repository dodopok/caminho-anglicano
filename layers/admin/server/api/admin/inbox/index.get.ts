import type { InboxPage } from '../../../../lib/types'
import { inboxQuery } from '../../../utils/panelSchemas'

export default defineEventHandler((event) => {
  const { kind, status, q, offset, limit } = queryOf(event, inboxQuery)
  return callPanel<InboxPage>('directory_panel_inbox', { p_kind: kind ?? null, p_status: status, p_query: q, p_offset: offset, p_limit: limit })
})
