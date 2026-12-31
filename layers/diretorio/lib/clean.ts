import type { Church, CityRow, CountryPayload, Service } from './types'
import { distanceKm } from './geo'
import { normalize, softenCaps } from './normalize'

/** Pedaços de endereço que o cadastro antigo guardou como se fossem a cidade. */
function cleanCity(city: string | undefined, region: string | undefined): string | undefined {
  const text = city?.trim()
  // Só a sigla do estado; "London" é cidade e condado.
  if (!text || (text === region && /^[A-Z]{2,3}$/.test(text)) || /^cep$/i.test(text)) return undefined
  const last = text
    .split(/\s[-–]\s/)
    .at(-1)!
    .trim()
  if (/\d/.test(last)) return undefined
  return last.replace(/^Mal\.? /, 'Marechal ')
}

/** Dia numa linha e hora na outra viram um culto só; o que ficou pela metade sai. */
export function cleanServices(services: Array<Partial<Service>> = []): Service[] {
  const cleaned: Service[] = []
  services.forEach((service, index) => {
    if (service.kind === 'note') return cleaned.push(service as Service)
    const next = services[index + 1]
    const time = service.time ?? (next && next.day == null ? next.time : undefined)
    if (service.day != null && time) cleaned.push({ ...service, day: service.day, time })
  })
  // Sábado na mesma hora dos dias úteis também é secretaria, e não o próximo culto.
  const office = new Set(cleaned.filter((service) => service.kind === 'office').map((service) => service.time))
  return cleaned.map((service) => (service.day === 6 && !service.kind && !service.label && office.has(service.time) ? { ...service, kind: 'office' } : service))
}

/**
 * Arruma o que veio torto do cadastro, sem mexer no banco: nome em caixa alta,
 * cidade que na verdade é a sigla do estado, diocese de outra jurisdição, e ponto do mapa em outra cidade.
 */
export function cleanPayload(payload: CountryPayload, cities: CityRow[] = []): CountryPayload {
  const centres = new Map(cities.map(([name, region, lat, lng]) => [normalize(name) + region, { lat, lng }]))
  const dioceses = new Map(payload.dioceses.map((diocese) => [diocese.slug, diocese.organization]))
  const cleanChurch = (church: Church): Church => {
    const isCapital = payload.country.code === 'BR' && normalize(church.city) === 'brasilia'
    const region = church.region ?? (isCapital ? 'DF' : undefined)
    const city = cleanCity(church.city, region)
    // O cadastro antigo guardava o texto de exemplo do campo quando ninguém o preenchia.
    const description = /^descrição opcional$/i.test(church.description?.trim() ?? '') ? undefined : church.description
    const cleaned: Church = {
      ...church,
      description,
      name: softenCaps(church.name.replace(/\s+/g, ' ').trim()),
      region,
      city,
      services: cleanServices(church.services),
      // Quem trocou de jurisdição e não tem diocese na nova ainda traz do banco a antiga.
      ...(church.diocese && dioceses.has(church.diocese) && dioceses.get(church.diocese) !== church.organization && { diocese: undefined }),
    }
    const centre = city ? centres.get(normalize(city) + (region ?? '')) : undefined
    if (centre && distanceKm(centre, church) > 60) Object.assign(cleaned, centre, { approximate: true })
    return cleaned
  }
  return { ...payload, churches: payload.churches.map(cleanChurch) }
}
