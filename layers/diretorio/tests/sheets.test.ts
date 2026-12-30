import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const folder = join(process.cwd(), 'layers/diretorio/data/igrejas')
const sheets = readdirSync(folder)
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => (JSON.parse(readFileSync(join(folder, file), 'utf8')) as Array<{ slug?: string }>).map(({ slug }) => ({ file, slug })))

describe('fichas das igrejas', () => {
  it('nenhuma repete o endereço de página de outra, nem entre países: a carga descartaria a segunda', () => {
    const first = new Map<string, string>()
    const repeated = sheets.filter(({ file, slug }) => {
      if (!slug) return false
      if (first.has(slug)) return true
      first.set(slug, file)
      return false
    })
    expect(repeated).toEqual([])
  })
})
