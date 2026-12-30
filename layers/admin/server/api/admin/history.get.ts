import type { HistoryPage } from '../../../lib/types'
import { historyQuery } from '../../utils/panelSchemas'

export default defineEventHandler((event) => {
  const { offset, limit } = queryOf(event, historyQuery)
  return callPanel<HistoryPage>('directory_panel_history', { p_offset: offset, p_limit: limit })
})
