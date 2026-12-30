import type { GooglePlace } from '../../../../lib/types'
import { placeBody } from '../../../utils/panelSchemas'
import { sanitizeForLog } from '../../../utils/sanitization'

interface Details {
  name?: string
  formatted_address?: string
  international_phone_number?: string
  website?: string
  url?: string
  geometry?: { location?: { lat: number, lng: number } }
}

const API = 'https://maps.googleapis.com/maps/api/place'

/** Procura uma igreja no Google, para preencher um cadastro. Só até três resultados: cada um custa uma consulta. */
export default defineEventHandler(async (event): Promise<GooglePlace[]> => {
  const { query } = await bodyOf(event, placeBody)
  const { googleMapsServerApiKey: key } = useRuntimeConfig()
  if (!key) throw createError({ statusCode: 503, message: 'A busca do Google não está configurada neste ambiente.' })
  try {
    const found = await $fetch<{ results?: Array<{ place_id: string }> }>(`${API}/textsearch/json`, { query: { query, language: 'pt-BR', key } })
    const details = await Promise.all((found.results ?? []).slice(0, 3).map(({ place_id }) =>
      $fetch<{ result?: Details }>(`${API}/details/json`, {
        query: { place_id, fields: 'name,formatted_address,international_phone_number,website,url,geometry', language: 'pt-BR', key },
      })))
    return details.flatMap(({ result }) => result?.name
      ? [{
          name: result.name,
          address: result.formatted_address ?? '',
          phone: result.international_phone_number,
          website: result.website,
          url: result.url,
          lat: result.geometry?.location?.lat,
          lng: result.geometry?.location?.lng,
        }]
      : [])
  }
  catch (error) {
    // O erro traz o endereço pedido, que leva a chave.
    console.error('Error searching Google Places:', sanitizeForLog(error instanceof Error ? error.message.replaceAll(String(key), '[REDACTED]') : 'unknown'))
    throw createError({ statusCode: 502, message: 'O Google não respondeu. Tente de novo.' })
  }
})
