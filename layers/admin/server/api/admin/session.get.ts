/** Diz ao painel se quem entrou é quem administra: a conferência é a de server/middleware/admin-auth.ts. */
export default defineEventHandler(async (event) => ({ email: await requireAdmin(event) }))
