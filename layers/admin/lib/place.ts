import { normalize } from '../../diretorio/lib/normalize'
import { distanceKm } from '../../diretorio/lib/geo'
import type { ChurchForm } from './form'
import type { FoundPlace, PanelCountry } from './types'

const inRange = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)

/** O ponto dentro de um link do Google Maps, do OpenStreetMap ou de "-19.93, -43.98" colado. */
export function parsePoint(text: string): { lat: number, lng: number } | null {
  const number = String.raw`(-?\d{1,3}\.\d+)`
  let decoded = text
  try {
    decoded = decodeURIComponent(text)
  }
  catch {
    // Um "%" solto: vale o texto como veio.
  }
  // `!3d…!4d…` é o lugar marcado; `@…` é só o centro da tela.
  for (const pattern of [`!3d${number}!4d${number}`, `[?&](?:q|query|ll|destination)=(?:loc:)?${number},\\s*${number}`, `mlat=${number}&mlon=${number}`, `@${number},${number}`, `#map=\\d+/${number}/${number}`, `^\\s*${number}\\s*[,; ]\\s*${number}\\s*$`]) {
    const found = decoded.match(new RegExp(pattern))
    if (!found) continue
    const [lat, lng] = [Number(found[1]), Number(found[2])]
    if (inRange(lat, lng)) return { lat, lng }
  }
  return null
}

export const mapsLink = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

/* ---------- endereço escrito pela pessoa ---------- */

type Region = PanelCountry['regions'][number]
export interface Address { address: string, city?: string, region?: string, postalCode?: string }

/** Uma frase, não um endereço: "não conheço nenhuma igreja aqui", "we moved to the school". */
export const isSentence = (text: string) => {
  const words = text.trim().split(/\s+/).length
  return words > 5 && (!/\d/.test(text) || /(^|\s)(i['’]m|i am|we|is|isn['’]t|are|moved|not|não|está|fica|mudou|mudamos|nos|somos|mudó)(?=\s|$)/i.test(text))
}

const POSTAL = /[\s,-]+(\d{5}-\d{3}|\d{5}(?:-\d{4})?|[A-Z]\d[A-Z]\s?\d[A-Z]\d|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})$/i
/** Siglas de estado que no endereço costumam ser outra coisa. */
const DIRECTIONS = /^(NE|SE|CT)$/
const COUNTRY = /[\s,]+(usa|u\.s\.a\.|united states(?: of america)?|brasil|brazil|canada|canadá|united kingdom|uk)\.?$/i

/** "2141 Porter SW\nWyoming, MI 49509" → rua, cidade, estado e código postal, cada um no seu campo. */
export function splitAddress(text: string, regions: Region[], city = ''): Address {
  let rest = text.trim().replace(/\s*\n\s*/g, ', ').replace(/,\s*,/g, ',').replace(COUNTRY, '')
  const found: Address = { address: rest }
  const postal = rest.match(POSTAL)
  if (postal) {
    found.postalCode = postal[1]!.toUpperCase()
    rest = rest.slice(0, postal.index)
  }
  const tail = rest.split(/[,/-]/).at(-1)!.trim()
  const regionAt = (part: string) => regions.find(({ code, names }) => part === code || [names.pt, names.en, names.es].some((name) => name && normalize(name) === normalize(part)))
  const words = tail.split(/\s+/)
  let region: Region | undefined
  for (let from = 0; from < words.length && !region; from++) {
    const part = words.slice(from).join(' ')
    region = regionAt(part)
    if (!region) continue
    const before = rest.slice(0, rest.length - part.length).replace(/[\s,/-]+$/, '')
    const afterCity = Boolean(city) && normalize(before).endsWith(normalize(city))
    // "Rua Bahia" não é a Bahia, "I Street NE" não é o Nebraska, e "New York" pode ser só a cidade.
    const isState = afterCity || (from ? part === region.code && Boolean(postal) && !DIRECTIONS.test(part) : normalize(part) !== normalize(city))
    if (before && isState) rest = before
    else region = undefined
  }
  if (region) found.region = region.code
  const end = city && rest.toLowerCase().endsWith(city.toLowerCase()) ? rest.slice(0, rest.length - city.length) : null
  if (end !== null && /[\s,-]$/.test(end)) {
    found.city = city
    rest = end
  }
  else if (region) {
    const last = rest.match(/^(.*\S)\s*,\s*([^,\d]+)$/)
    if (last) {
      found.city = last[2]!.trim()
      rest = last[1]!
    }
  }
  found.address = rest.replace(/[\s,-]+$/, '') || text.trim()
  return found
}

/* ---------- o ponto do endereço ---------- */

/** O que se procura no mapa. Mudou, o ponto antigo já não vale. */
export const addressQuery = (form: ChurchForm, regions: Region[]) =>
  [form.address, form.city, regions.find((region) => region.code === form.region)?.names.pt, form.postalCode].map((part) => part?.trim()).filter(Boolean).join(', ')

const digitsOf = (text: string): string[] => text.match(/\d+/g) ?? []

/** Palavras que toda rua tem. */
const STREET_WORDS = new Set('rua avenida av travessa praca alameda estrada rodovia street st avenue ave road rd drive dr lane ln boulevard blvd court ct way place pl highway hwy north south east west suite ste centro the of da de do das dos'.split(' '))
/** O nome da rua aparece no lugar achado: outra rua com o mesmo número não serve. */
function sameStreet(address: string, label: string, number: string): boolean {
  const names = normalize(address).split(' ').filter((word) => word.length > 1 && word !== number && !STREET_WORDS.has(word))
  const found = new Set(normalize(label).split(' '))
  return !names.length || names.some((word) => found.has(word))
}

/**
 * O lugar que é mesmo o endereço procurado: tem a rua e o número, e está na cidade, no código
 * postal ou perto do ponto de antes. Na dúvida, nenhum: um ponto errado leva a pessoa à rua errada.
 */
export function pickPlace(places: FoundPlace[], form: ChurchForm): FoundPlace | undefined {
  const number = digitsOf(form.address)[0]
  const near = !form.unplaced && form.lat !== null && form.lng !== null ? { lat: form.lat, lng: form.lng } : null
  return places.find((place) => {
    if (place.approximate || !number || !digitsOf(place.label).includes(number) || !sameStreet(form.address, place.label, number)) return false
    return (Boolean(form.city) && normalize(place.city ?? '') === normalize(form.city))
      || (Boolean(form.postalCode) && place.postalCode?.slice(0, 5) === form.postalCode.slice(0, 5))
      || (near !== null && distanceKm(near, place) < 30)
  })
}

/** Até aqui é a mesma quadra: o ponto que a ficha já tem serve, e pode ser até melhor. */
export const SAME_PLACE_KM = 0.12
export const pointDistance = (form: ChurchForm, place: { lat: number, lng: number }) =>
  form.lat === null || form.lng === null || form.unplaced || form.approximate ? Infinity : distanceKm({ lat: form.lat, lng: form.lng }, place)
