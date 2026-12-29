import type { Lang } from './types'

export interface Point {
  lat: number
  lng: number
}

const RAD = Math.PI / 180

/** Distância em km entre dois pontos. */
export function distanceKm(a: Point, b: Point): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Rumo de `a` para `b`, em graus a partir do norte. */
export function bearing(a: Point, b: Point): number {
  const dLng = (b.lng - a.lng) * RAD
  const y = Math.sin(dLng) * Math.cos(b.lat * RAD)
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos(dLng)
  return (Math.atan2(y, x) / RAD + 360) % 360
}

/** Texto da distância, em milhas onde o país usa milhas e a página está em inglês. */
export function distanceLabel(km: number, lang: Lang, miles = false): string {
  const locale = lang === 'pt' ? 'pt-BR' : 'en'
  const number = (value: number) => (value < 10 ? value.toLocaleString(locale, { maximumFractionDigits: 1 }) : Math.round(value).toLocaleString(locale))
  if (miles && lang === 'en') return `${number(Math.max(0.1, km / 1.609))} mi`
  return km < 0.95 ? `${Math.max(1, Math.round(km * 10)) * 100} m` : `${number(km)} km`
}

/** Mercator, calibrada sobre os contornos dos estados em `public/diretorio/mapas`. */
export function project({ lat, lng }: Point): [number, number] {
  const mercator = (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  return [15.6122 * lng + 1155.4126, -15.5105 * mercator + 82.2106]
}
