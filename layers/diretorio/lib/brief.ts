import { slugify } from './normalize'
import type { Answers, Church, CountryPayload } from './types'

/** Acima disto o país vai ao aparelho só com o que a busca, o mapa e o quiz usam. */
const MANY_CHURCHES = 1500

export const isMany = (churches: number) => churches > MANY_CHURCHES
export const hasManyChurches = (payload: Pick<CountryPayload, 'churches'>) => isMany(payload.churches.length)

/** A resposta sem as páginas de onde veio, que quase nunca se repetem. */
const briefAnswers = (answers?: Answers) =>
  answers && (Object.fromEntries(Object.entries(answers).map(([topic, answer]) => [topic, answer && { ...answer, sources: undefined }])) as Answers)

/** O que falta aqui (endereço, contatos, clero, fontes) chega quando a ficha abre. */
export const briefChurch = ({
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
  unplaced,
  checkedAt,
}: Church): Church => ({
  slug,
  name,
  number,
  city,
  region,
  postalCode,
  // O ponto vai inteiro: com ele arredondado, a igreja mais perto no aparelho nem sempre seria a mesma do servidor.
  lat,
  lng,
  organization,
  diocese,
  services,
  languages,
  features,
  answers: briefAnswers(answers),
  closed,
  unplaced,
  // A data da ficha, para o sitemap; quase todas as de um país são iguais e viajam uma vez só.
  checkedAt,
})

export const briefPayload = (payload: CountryPayload): CountryPayload =>
  hasManyChurches(payload) ? { ...payload, churches: payload.churches.map(briefChurch), brief: true } : payload

/** Campos que quase nunca se repetem vão em cada linha; os outros, uma vez só em `pool`. */
const OWN = ['slug', 'name', 'number', 'postalCode', 'lat', 'lng'] as const
const SHARED = ['city', 'region', 'organization', 'diocese', 'languages', 'features', 'answers', 'closed', 'unplaced', 'checkedAt'] as const

type OwnValue = string | number | null

/** O endereço da página quase sempre sai do nome; aí vai só o número da forma que ele tem. */
const slugOf = (...parts: Array<string | undefined>) => slugify(parts.join(' ').replace(/['’`´]/g, ''))
const SLUGS = [
  ({ name }: Church) => slugOf(name),
  ({ name, city }: Church) => slugOf(name, city),
  ({ name, city, region }: Church) => slugOf(name, city, region),
]
const slugForm = (church: Church) => {
  const at = SLUGS.findIndex((form) => form(church) === church.slug)
  return at < 0 ? church.slug : at
}
type PackedChurch = [own: OwnValue[], shared: Array<number | null>, services: number[]]

/** País grande como viaja pela rede: com milhares de igrejas, nomes de campo e valores repetidos seriam quase tudo. */
export interface PackedCountry extends Omit<CountryPayload, 'churches'> {
  packed: { pool: unknown[]; churches: PackedChurch[] }
}

const trim = <T>(list: Array<T | null>) => list.slice(0, list.findLastIndex((value) => value !== null) + 1)

export function packCountry({ churches, ...payload }: CountryPayload): PackedCountry {
  const pool: unknown[] = []
  const places = new Map<string, number>()
  const place = (value: unknown) => {
    const key = JSON.stringify(value)
    const known = places.get(key)
    if (known !== undefined) return known
    places.set(key, pool.length)
    return pool.push(value) - 1
  }
  return {
    ...payload,
    packed: {
      churches: churches.map((church) => [
        trim(OWN.map((field) => (field === 'slug' ? slugForm(church) : (church[field] ?? null)))),
        trim(SHARED.map((field) => (church[field] === undefined || church[field] === null ? null : place(church[field])))),
        (church.services ?? []).map(place),
      ]),
      pool,
    },
  }
}

export function unpackCountry(country: CountryPayload | PackedCountry): CountryPayload {
  if (!('packed' in country)) return country
  const { packed, ...payload } = country
  const churches = packed.churches.map(([own, shared, services]) => {
    const church: Record<string, unknown> = {}
    own.forEach((value, at) => value !== null && (church[OWN[at]!] = value))
    shared.forEach((at, field) => at !== null && (church[SHARED[field]!] = packed.pool[at]))
    if (services.length) church.services = services.map((at) => packed.pool[at])
    if (typeof church.slug === 'number') church.slug = SLUGS[church.slug]!(church as unknown as Church)
    return church as unknown as Church
  })
  return { ...payload, churches }
}

/** Igrejas somadas por quadrado do mapa: [latitude, longitude, quantas]. */
export function gridPoints(churches: Church[], size = 1): Array<[number, number, number]> {
  const cells = new Map<string, [number, number, number]>()
  for (const { lat, lng, closed, unplaced } of churches) {
    if (closed || unplaced) continue
    const id = `${Math.floor(lat / size)}|${Math.floor(lng / size)}`
    const cell = cells.get(id) ?? [0, 0, 0]
    cells.set(id, [cell[0] + lat, cell[1] + lng, cell[2] + 1])
  }
  return [...cells.values()].map(([lat, lng, count]) => [Number((lat / count).toFixed(2)), Number((lng / count).toFixed(2)), count])
}
