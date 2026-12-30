import type { FoundPlace } from '../../lib/types'

interface GeoapifyResponse {
  error?: string
  message?: string
  results?: Array<{
    lat?: number
    lon?: number
    city?: string
    state?: string
    state_code?: string
    county?: string
    postcode?: string
    formatted?: string
    result_type?: string
  }>
}

/** Nossos códigos de país são os da ISO, menos as nações do Reino Unido, que lá são uma só. */
const ISO: Record<string, string> = { ENG: 'gb', SCT: 'gb', WLS: 'gb', NIR: 'gb' }

const redactApiKey = (value: string) => value.replace(/([?&]apiKey=)[^&\s"]+/gi, '$1[REDACTED]')

/** Lugares possíveis para um endereço, do mais provável ao menos. Sem `country`, procura no mundo todo. */
export async function searchAddress(address: string, country?: string): Promise<FoundPlace[]> {
  const { geoapifyApiKey } = useRuntimeConfig()
  if (!geoapifyApiKey) throw createError({ statusCode: 503, message: 'A busca de endereços não está configurada neste ambiente.' })
  const params = new URLSearchParams({ text: address.trim(), lang: 'pt', limit: '5', format: 'json', apiKey: String(geoapifyApiKey) })
  if (country) params.set('filter', `countrycode:${ISO[country] ?? country.toLowerCase()}`)
  try {
    const { results = [] } = await $fetch<GeoapifyResponse>(`https://api.geoapify.com/v1/geocode/search?${params}`)
    return results.flatMap((result) =>
      typeof result.lat === 'number' && typeof result.lon === 'number'
        ? [{
            lat: result.lat,
            lng: result.lon,
            label: result.formatted ?? address.trim(),
            city: result.city,
            region: result.state_code?.replace(/^[A-Z]{2}-/i, ''),
            regionName: result.state ?? result.county,
            postalCode: result.postcode,
            // Achou só a cidade ou o bairro, não a rua.
            approximate: !['building', 'street', 'amenity'].includes(result.result_type ?? '') || undefined,
          }]
        : [])
  }
  catch (error) {
    console.error('Geoapify geocoding error:', redactApiKey(error instanceof Error ? error.message : 'Unknown error'))
    throw createError({ statusCode: 502, message: 'A busca de endereços não respondeu. Tente de novo ou marque o ponto no mapa.' })
  }
}
