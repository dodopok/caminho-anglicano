import { briefPayload, hasManyChurches, packCountry } from '../../../../lib/brief'
import { getCountry } from '../../../utils/directory'

/** Um país inteiro, para a busca, o mapa e o quiz rodarem no aparelho da pessoa. */
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')?.toUpperCase() ?? ''
  const payload = /^[A-Z]{2,3}$/.test(code) ? await getCountry(code) : null
  if (!payload) throw createError({ statusCode: 404, message: 'País não encontrado' })
  return hasManyChurches(payload) ? packCountry(briefPayload(payload)) : payload
})
