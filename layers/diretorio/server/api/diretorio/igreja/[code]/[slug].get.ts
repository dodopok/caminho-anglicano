import { getCountry } from '../../../../utils/directory'

/** Tudo sobre uma igreja, para a folha de um país que chegou resumido (`lib/brief.ts`). */
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase() ?? ''
  const slug = getRouterParam(event, 'slug') ?? ''
  const payload = /^[A-Z]{2,3}$/.test(code) ? await getCountry(code) : null
  const church = payload?.churches.find((entry) => entry.slug === slug)
  if (!church) throw createError({ statusCode: 404, message: 'Igreja não encontrada' })
  return church
})
