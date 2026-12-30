import type { SearchPage } from '../../../../lib/types'
import { searchQuery } from '../../../utils/panelSchemas'

export default defineEventHandler((event) => {
  const { q, country, region, organization, filter, offset, limit } = queryOf(event, searchQuery)
  return callPanel<SearchPage>('directory_panel_search', {
    p_query: q, p_country: country ?? null, p_region: region, p_organization: organization, p_filter: filter ?? null, p_offset: offset, p_limit: limit,
  })
})
