import type { Country } from './types'

/** `public/diretorio/mapas/{país}.json`, já projetado (lib/geo.ts → project). */
export interface MapFile {
  box: [number, number, number, number]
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

/** Os pontos surgem do centro do país para fora: atraso em ms. */
export function rippleDelay([x, y]: [number, number], [left, top, right, bottom]: MapFile['box']): number {
  return Math.round((Math.hypot(x - (left + right) / 2, y - (top + bottom) / 2) / Math.hypot(right - left, bottom - top)) * 1500)
}
