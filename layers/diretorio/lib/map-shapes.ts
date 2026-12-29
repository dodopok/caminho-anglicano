import type { Country } from './types'

/** `public/diretorio/mapas/{país}.json`, já projetado (lib/geo.ts → project). */
type Box = [left: number, top: number, right: number, bottom: number]

/** Ilha distante desenhada num quadro perto do continente, como nos atlas. */
export interface Inset {
  /** Onde ela fica de verdade. */
  from: Box
  /** Quanto ela anda até o quadro. */
  by: [number, number]
  frame: Box
  path: string
}

export interface MapFile {
  box: Box
  /** Só no mapa do início, que não se arrasta; o da busca mostra a distância real. */
  home?: { box: Box; insets: Inset[] }
  /** [código do estado, contorno]; um só, sem código, onde não há divisão. */
  shapes: Array<[string, string]>
  /** Nações vizinhas nas ilhas britânicas. */
  neighbours?: string[]
}

export interface WorldFile {
  height: number
  /** [código do país, contorno]; "GB" é o Reino Unido inteiro. */
  shapes: Array<[string, string]>
}

export interface CountryMap extends MapFile {
  /** Países em volta, para situar. */
  background: string[]
}

export const hasMap = (country: Pick<Country, 'coverage'>) => country.coverage > 1

/** O contorno do Brasil já vem sozinho; nos outros, os vizinhos ajudam a reconhecer. */
export function withBackground(country: Pick<Country, 'code' | 'britain'>, map: MapFile, world: Array<[string, string]>): CountryMap {
  const near = world.filter(([code]) => code !== country.code && !(country.britain && (code === 'GB' || code === 'IE'))).map(([, path]) => path)
  return { ...map, background: [...near, ...(map.neighbours ?? [])] }
}

/** Um ponto do mapa do início: o que está numa ilha distante anda com ela. */
export function homePoint([x, y]: [number, number], map: Pick<MapFile, 'home'>): [number, number] {
  const inset = map.home?.insets.find(({ from: [left, top, right, bottom] }) => x >= left && x <= right && y >= top && y <= bottom)
  return inset ? [x + inset.by[0], y + inset.by[1]] : [x, y]
}

/** Os pontos surgem do centro do país para fora: atraso em ms. */
export function rippleDelay([x, y]: [number, number], [left, top, right, bottom]: Box): number {
  return Math.round((Math.hypot(x - (left + right) / 2, y - (top + bottom) / 2) / Math.hypot(right - left, bottom - top)) * 1500)
}
