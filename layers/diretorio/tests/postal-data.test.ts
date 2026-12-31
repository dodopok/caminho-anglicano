import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { distanceKm } from '../lib/geo'
import { isPostalCode, postalFile, postalPoint, POSTAL_SYSTEMS, type PostalRow } from '../lib/postal'

/**
 * Confere as tabelas de `public/diretorio/codigos-postais` com as igrejas que têm código e ponto no
 * cadastro: as duas coisas vieram de lugares diferentes, e têm de concordar.
 */
const root = join(process.cwd(), 'layers/diretorio')
const read = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T
const files = new Map<string, PostalRow[]>()
function rowsOf(file: string): PostalRow[] {
  const path = join(root, 'public/diretorio', `${file}.json`)
  if (!files.has(file)) files.set(file, existsSync(path) ? read(path) : [])
  return files.get(file)!
}

interface Sheet {
  country?: string
  data?: { postalCode?: string; lat?: number; lng?: number }
}
const churches = readdirSync(join(root, 'data/igrejas'))
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => read<Sheet[]>(join(root, 'data/igrejas', file)))
  .flatMap(({ country = '', data: { postalCode = '', lat, lng } = {} }) =>
    lat !== undefined && lng !== undefined && isPostalCode(postalCode, country) ? [{ country, postalCode, lat, lng }] : [],
  )

describe('tabelas de códigos postais (pnpm diretorio:codigos-postais)', () => {
  it.each(Object.keys(POSTAL_SYSTEMS))('%s: o ponto do código fica perto das igrejas que o usam', (country) => {
    const own = churches.filter((church) => church.country === country)
    expect(own.length).toBeGreaterThan(0)
    const away = own.map(({ postalCode, ...church }) => {
      const point = postalPoint(postalCode, country, rowsOf(postalFile(postalCode, country)!))
      return point ? distanceKm(point, church) : Infinity
    })
    // Códigos do interior cobrem áreas grandes, e há ficha com o código errado: vale a do meio, e quase todas.
    away.sort((a, b) => a - b)
    expect(away[away.length >> 1]).toBeLessThan(10)
    expect(away.filter((km) => km < 50).length / away.length).toBeGreaterThan(0.9)
  })
})
