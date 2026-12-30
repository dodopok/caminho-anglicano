import { toCsv } from '../../../../lib/csv'
import type { SearchPage } from '../../../../lib/types'
import { searchQuery } from '../../../utils/panelSchemas'

const PAGE = 500
/** Acima disto a planilha não ajuda ninguém, e o banco é pequeno. */
const MAX_ROWS = 5000

/** A mesma busca da tela, numa planilha. */
export default defineEventHandler(async (event) => {
  const { q, country, region, organization, filter } = queryOf(event, searchQuery)
  const items: SearchPage['items'] = []
  let total = 0
  do {
    const page = await callPanel<SearchPage>('directory_panel_search', {
      p_query: q, p_country: country ?? null, p_region: region, p_organization: organization, p_filter: filter ?? null, p_offset: items.length, p_limit: PAGE,
    })
    if (!page.items.length) break
    items.push(...page.items)
    total = page.total
  } while (items.length < Math.min(total, MAX_ROWS))
  setHeader(event, 'content-type', 'text/csv; charset=utf-8')
  setHeader(event, 'content-disposition', 'attachment; filename="igrejas.csv"')
  return toCsv(items)
})
