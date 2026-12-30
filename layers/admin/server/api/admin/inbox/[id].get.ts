import type { InboxItem, InboxPage } from '../../../../lib/types'

export default defineEventHandler(async (event): Promise<InboxItem> => {
  const id = getRouterParam(event, 'id') ?? ''
  const found = /^[0-9a-f-]{36}$/i.test(id) ? await callPanel<InboxPage>('directory_panel_inbox', { p_id: id }) : null
  const [item] = found?.items ?? []
  if (!item) throw createError({ statusCode: 404, message: 'Este item não existe mais.' })
  return item
})
