import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import dioceses from '../data/dioceses.json'
import organizations from '../data/jurisdicoes.json'
import sources from '../data/logos.json'
import { LOGOS, monogram } from '../lib/logos'

const files = readdirSync(join(process.cwd(), 'layers/diretorio/public/diretorio/logos'))

describe('logos das jurisdições e das dioceses', () => {
  it('cada logo da lista tem arquivo, origem e dono', () => {
    const slugs = [...LOGOS].sort()
    expect(files.map((file) => file.replace(/\.webp$/, '')).sort()).toEqual(slugs)
    expect(sources.map((source) => source.slug).sort()).toEqual(slugs)
    const known = new Set([...organizations, ...dioceses].map((entry) => entry.slug))
    expect(slugs.filter((slug) => !known.has(slug))).toEqual([])
  })
})

describe('jurisdição sem logo', () => {
  it('mostra a sigla ou as iniciais', () => {
    expect(monogram({ acronym: 'IEAB', names: { pt: '', en: '' } })).toBe('IEAB')
    expect(monogram({ names: { pt: 'Igreja da Nigéria', en: 'Church of Nigeria' } })).toBe('CN')
    expect(monogram({ names: { pt: '', en: 'Church of South India and Church of North India' } })).toBe('CSIC')
  })
})
