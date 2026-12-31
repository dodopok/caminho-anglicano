import { LANGUAGE } from './languages'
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
  const locale = LANGUAGE[lang].tag
  const number = (value: number) => (value < 10 ? value.toLocaleString(locale, { maximumFractionDigits: 1 }) : Math.round(value).toLocaleString(locale))
  if (miles && lang === 'en') return `${number(Math.max(0.1, km / 1.609))} mi`
  return km < 0.95 ? `${Math.max(1, Math.round(km * 10)) * 100} m` : `${number(km)} km`
}

/** Mercator, calibrada sobre os contornos dos estados em `public/diretorio/mapas`. */
const MAP = { perLng: 15.6122, left: 1155.4126, perLat: 15.5105, top: 82.2106 }

export function project({ lat, lng }: Point): [number, number] {
  const mercator = (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
  return [MAP.perLng * lng + MAP.left, -MAP.perLat * mercator + MAP.top]
}

/** O contrário de `project`. */
export function unproject([x, y]: [number, number]): Point {
  const mercator = (MAP.top - y) / MAP.perLat
  return { lat: (Math.atan(Math.exp(mercator * RAD)) / RAD) * 2 - 90, lng: (x - MAP.left) / MAP.perLng }
}

/** Os contornos são um pouco mais baixos que a Mercator exata: a altura do desenho compensa, para bater com as ruas. */
export const MAP_ASPECT = MAP.perLat / MAP.perLng

/** Zoom do mapa de ruas (azulejos de 512) em que um pixel vale `unit` unidades do desenho. */
export const streetZoom = (unit: number) => Math.log2((360 * MAP.perLng) / unit / 512)
/** O contrário: quanto vale um pixel num zoom do mapa de ruas. */
export const unitAtZoom = (zoom: number) => (360 * MAP.perLng) / (512 * 2 ** zoom)
