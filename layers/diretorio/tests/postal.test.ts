import { describe, expect, it } from 'vitest'
import { isPostalCode, postalFile, postalLabel, postalPoint, type PostalRow } from '../lib/postal'
import { cnefeReader, createPostalTable, readGeoNames } from '../scripts/postal-table'

describe('formato de cada país', () => {
  it.each([
    ['BR', '50050-000', 'BR/5'],
    ['US', '10027-1234', 'US/1'],
    ['PR', '00901', 'US/0'],
    ['CA', 'k1n 6n5', 'CA/K'],
    ['CA', 'V6B', 'CA/V'],
    ['ENG', 'SW1A 1AA', 'GB/S'],
    ['SCT', 'eh1', 'GB/E'],
    ['IM', 'IM1 1AA', 'GB/I'],
    ['IE', 'D02 X285', 'IE/D'],
    ['IE', 'd6w', 'IE/D'],
    ['IE', 'BT9 5AA', 'GB/B'],
    ['JP', '100-0001', 'JP/1'],
    ['NL', '1012 AB', 'NL/1'],
  ])('%s: "%s" está em %s', (country, typed, file) => {
    expect(isPostalCode(typed, country)).toBe(true)
    expect(postalFile(typed, country)).toBe(`codigos-postais/${file}`)
  })

  it('o que não é código do país não é procurado', () => {
    for (const [country, typed] of [['US', 'Recife'], ['US', '1002'], ['BR', '10027'], ['ENG', '10027'], ['IE', 'dublin'], ['KE', '00100']] as const)
      expect(postalFile(typed, country)).toBeNull()
  })

  it('escreve o código como no país', () => {
    expect(postalLabel('10027', 'US', 'pt')).toBe('ZIP 10027')
    expect(postalLabel('6005', 'AU', 'pt')).toBe('código postal 6005')
    expect(postalLabel('sw1a 1aa', 'ENG', 'en')).toBe('SW1A 1AA')
  })
})

describe('ponto do código', () => {
  const zips: PostalRow[] = [['10025', 40.8, -73.97], ['10027', 40.81, -73.95], ['10301', 40.63, -74.09]]

  it('é o da tabela', () => expect(postalPoint('10027', 'US', zips)).toEqual({ lat: 40.81, lng: -73.95 }))

  it('sem o código, é o meio dos que começam igual', () => {
    expect(postalPoint('10029', 'US', zips)).toEqual({ lat: 40.81, lng: -73.95 })
  })

  it('sem nenhum parecido, não inventa', () => {
    expect(postalPoint('19999', 'US', zips)).toBeNull()
    expect(postalPoint('10027', 'US', [])).toBeNull()
  })

  it('não confunde SW1 com SW11, nem com o setor 1 de SW1', () => {
    const london: PostalRow[] = [['SW1A 1', 51.501, -0.141], ['SW11 1', 51.464, -0.167], ['SW1 1', 51.49, -0.14]]
    expect(postalPoint('SW11 1AA', 'ENG', london)).toMatchObject({ lat: 51.464 })
    expect(postalPoint('SW1 1AA', 'ENG', london)).toMatchObject({ lat: 51.49 })
    expect(postalPoint('SW1A 9ZZ', 'ENG', london)).toMatchObject({ lat: 51.501 })
    expect(postalPoint('SW1', 'ENG', london)).toMatchObject({ lat: 51.49 })
  })
})

describe('tabela de códigos', () => {
  it('no Brasil, junta os endereços do bairro, e um ponto errado não muda o lugar', () => {
    const table = createPostalTable('BR')
    const read = cnefeReader('\uFEFFCOD_UF;CEP;DSC_LOCALIDADE;LATITUDE;LONGITUDE;NV_GEO_COORD')
    for (const line of ['26;50050000;BOA VISTA;-8.0601;-34.8901;1', '26;50050230;"BOA VISTA";-8.0612;-34.8912;1', '26;50050999;BOA VISTA;-23.5;-46.6;6'])
      expect(table.add(...read(line))).toBe(true)
    expect(table.add(...read('26;50050000;BOA VISTA;;;1'))).toBe(false)
    expect(Object.fromEntries(table.files())).toEqual({ 5: [['50050', -8.061, -34.891]] })
  })

  it('devolve o zero que o CEP de São Paulo perdeu', () => {
    const table = createPostalTable('BR')
    table.add(...cnefeReader('CEP;LATITUDE;LONGITUDE')('1305000;-23.552;-46.651'))
    expect([...table.files().keys()]).toEqual(['0'])
  })

  it('avisa se o CNEFE mudar de formato', () => expect(() => cnefeReader('CEP;LAT;LON')).toThrow('LATITUDE'))

  it('lê o GeoNames e reduz o código britânico ao setor', () => {
    const table = createPostalTable('ENG')
    const line = (code: string, lat: string, lng: string) => ['GB', code, 'London', 'England', 'ENG', '', '', '', '', lat, lng, '6'].join('\t')
    for (const [code, lat] of [['SW1A 1AA', '51.501'], ['SW1A 1AB', '51.503'], ['SW1A 2AA', '51.504'], ['GIR 0AA', '53.4']]) {
      const row = readGeoNames(line(code!, lat!, '-0.141'))
      if (row) table.add(...row)
    }
    expect(readGeoNames(line('SW1A 1AA', '', ''))).toBeNull()
    expect([...table.files().get('S')!.map(([code]) => code)]).toEqual(['SW1A 1', 'SW1A 2'])
    expect(table.files().has('G')).toBe(false)
  })

  it('o que foi guardado de cada estado dá o mesmo que ler tudo de uma vez', () => {
    const rows = [['50050000', -8.06, -34.89], ['50050001', -8.08, -34.87], ['50050002', -8.07, -34.88], ['55000000', -8.28, -35.97]] as const
    const [all, parts] = [createPostalTable('BR'), createPostalTable('BR')]
    rows.forEach((row, at) => {
      all.add(...row)
      const part = createPostalTable('BR')
      part.add(...rows[at]!)
      parts.merge(JSON.parse(JSON.stringify(part.counts())))
    })
    expect(parts.files()).toEqual(all.files())
  })
})
