import type { Church, CountryPayload } from './types'

/** Acima disto o país vai ao aparelho só com o que a busca, o mapa e o quiz usam. */
const MANY_CHURCHES = 1500

export const hasManyChurches = (payload: Pick<CountryPayload, 'churches'>) => payload.churches.length > MANY_CHURCHES

/** O que falta aqui (endereço, contatos, clero, fontes) chega quando a ficha abre. */
const briefChurch = ({
  slug,
  name,
  number,
  city,
  region,
  postalCode,
  lat,
  lng,
  organization,
  diocese,
  services,
  languages,
  features,
  answers,
  closed,
}: Church): Church => ({
  slug,
  name,
  number,
  city,
  region,
  postalCode,
  // Quatro casas são uns dez metros: bastam para a distância e para o mapa.
  lat: Number(lat.toFixed(4)),
  lng: Number(lng.toFixed(4)),
  organization,
  diocese,
  services,
  languages,
  features,
  answers,
  closed,
})

export const briefPayload = (payload: CountryPayload): CountryPayload =>
  hasManyChurches(payload) ? { ...payload, churches: payload.churches.map(briefChurch), brief: true } : payload

/** Igrejas somadas por quadrado do mapa: [latitude, longitude, quantas]. */
export function gridPoints(churches: Church[], size = 1): Array<[number, number, number]> {
  const cells = new Map<string, [number, number, number]>()
  for (const { lat, lng, closed } of churches) {
    if (closed) continue
    const id = `${Math.floor(lat / size)}|${Math.floor(lng / size)}`
    const cell = cells.get(id) ?? [0, 0, 0]
    cells.set(id, [cell[0] + lat, cell[1] + lng, cell[2] + 1])
  }
  return [...cells.values()].map(([lat, lng, count]) => [Number((lat / count).toFixed(2)), Number((lng / count).toFixed(2)), count])
}
