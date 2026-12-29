import { getCountry } from '../../../utils/directory'

/** Um país inteiro, para a busca, o mapa e o quiz rodarem no aparelho da pessoa; o grande vai resumido (`lib/brief.ts`). */
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase() ?? ''
  const country = /^[A-Z]{2,3}$/.test(code) ? await getCountry(code) : null
  if (!country) throw createError({ statusCode: 404, message: 'País não encontrado' })
  return country.wire()
})
