/** Tudo em /api/admin exige quem administra; nada dali pode ficar guardado em cache. */
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/admin/')) return
  setHeader(event, 'cache-control', 'private, no-store')
  await requireAdmin(event)
})
