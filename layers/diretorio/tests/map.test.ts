import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { project } from '../lib/geo'
import { homePoint, type MapFile } from '../lib/map-shapes'

const FOLDER = join(process.cwd(), 'layers/diretorio/public/diretorio/mapas')
const portugal = JSON.parse(readFileSync(join(FOLDER, 'PT.json'), 'utf8')) as MapFile
const inside = ([x, y]: [number, number], [left, top, right, bottom]: MapFile['box']) => x >= left && x <= right && y >= top && y <= bottom

describe('ilha distante no mapa do início', () => {
  it('o Funchal aparece no quadro ao lado do continente', () => {
    const funchal = project({ lat: 32.649, lng: -16.914 })
    expect(inside(funchal, portugal.box)).toBe(true)
    expect(inside(homePoint(funchal, portugal), portugal.home!.insets[0]!.frame)).toBe(true)
  })

  it('o continente não sai do lugar, nem o mapa de quem não tem ilha', () => {
    const lisbon = project({ lat: 38.717, lng: -9.161 })
    expect(homePoint(lisbon, portugal)).toEqual(lisbon)
    expect(homePoint(lisbon, {})).toEqual(lisbon)
  })

  it('todo quadro cabe no mapa', () => {
    for (const file of readdirSync(FOLDER).filter((name) => /^[A-Z]+\.json$/.test(name))) {
      const { home } = JSON.parse(readFileSync(join(FOLDER, file), 'utf8')) as MapFile
      for (const { frame } of home?.insets ?? []) {
        expect(inside([frame[0], frame[1]], home!.box), file).toBe(true)
        expect(inside([frame[2], frame[3]], home!.box), file).toBe(true)
      }
    }
  })
})
