import { describe, expect, it } from 'vitest'
import { project, streetZoom, unitAtZoom, unproject } from '../lib/geo'
import { pinBox, placeLabels, wrapName } from '../lib/map-labels'

const label = (key: string, x: number, y: number) => ({ key, x, y, title: ['Paróquia da Trindade'], detail: 'IEAB' })

describe('nomes no mapa', () => {
  it('nome longo quebra em duas linhas, e o resto vira reticências', () => {
    expect(wrapName('Catedral Anglicana de São Paulo')).toEqual(['Catedral Anglicana de', 'São Paulo'])
    expect(wrapName('Igreja Anglicana Paróquia de São Tiago e São João Evangelista')).toEqual(['Igreja Anglicana', 'Paróquia de São Tiago e…'])
    expect(wrapName('Trindade')).toEqual(['Trindade'])
  })

  it('sozinha, a igreja leva o nome embaixo', () => {
    expect(placeLabels([label('a', 100, 100)], [pinBox(100, 100, false)])).toMatchObject([{ key: 'a', anchor: 'middle', left: 100 }])
  })

  it('com um ponto embaixo, o nome vai para o lado', () => {
    const [placed] = placeLabels([label('a', 100, 100)], [pinBox(100, 100, false), pinBox(100, 135, false)])
    expect(placed!.anchor).toBe('start')
  })

  it('sem espaço, vale o primeiro da lista e nenhum nome cobre outro', () => {
    const crowd = Array.from({ length: 12 }, (_, index) => label(String(index), 100 + index * 6, 100 + (index % 3) * 6))
    const pins = crowd.map(({ x, y }) => pinBox(x, y, false))
    const placed = placeLabels(crowd, pins)
    for (const { box, key } of placed) {
      const others = [...pins, ...placed.filter((other) => other.key !== key).map((other) => other.box)]
      expect(others.some((other) => box[0] < other[2] && other[0] < box[2] && box[1] < other[3] && other[1] < box[3])).toBe(false)
    }
    expect(placed.length).toBeLessThan(crowd.length)
  })
})

describe('desenho e ruas no mesmo lugar', () => {
  it('unproject desfaz project', () => {
    for (const point of [{ lat: -23.55, lng: -46.63 }, { lat: 51.5, lng: -0.12 }, { lat: 0, lng: 0 }]) {
      const back = unproject(project(point))
      expect(back.lat).toBeCloseTo(point.lat, 8)
      expect(back.lng).toBeCloseTo(point.lng, 8)
    }
  })

  it('o zoom das ruas corresponde à escala do desenho', () => {
    expect(streetZoom(unitAtZoom(14))).toBeCloseTo(14)
    // Em zoom 0, o mundo todo cabe num azulejo de 512.
    expect(unitAtZoom(0) * 512).toBeCloseTo(project({ lat: 0, lng: 180 })[0] - project({ lat: 0, lng: -180 })[0])
  })
})
