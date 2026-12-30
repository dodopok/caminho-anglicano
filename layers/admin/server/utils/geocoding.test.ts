import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { searchAddress } from './geocoding'

const fetchMock = vi.fn()
const asked = () => new URL(fetchMock.mock.calls[0]![0] as string).searchParams

describe('searchAddress', () => {
  beforeEach(() => {
    vi.stubGlobal('useRuntimeConfig', () => ({ geoapifyApiKey: 'test-geoapify-key' }))
    vi.stubGlobal('$fetch', fetchMock)
    vi.stubGlobal('createError', (error: { message: string }) => Object.assign(new Error(error.message), error))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    fetchMock.mockReset()
  })

  it('procura no país da igreja e devolve o que o painel usa', async () => {
    fetchMock.mockResolvedValue({
      results: [
        { lat: -22.9, lon: -43.1, city: 'Rio de Janeiro', state: 'Rio de Janeiro', state_code: 'BR-RJ', postcode: '20000-000', formatted: 'Rua Exemplo, Rio', result_type: 'building' },
        { formatted: 'sem ponto' },
      ],
    })
    expect(await searchAddress(' Rua Exemplo, Rio ', 'BR')).toEqual([
      { lat: -22.9, lng: -43.1, label: 'Rua Exemplo, Rio', city: 'Rio de Janeiro', region: 'RJ', regionName: 'Rio de Janeiro', postalCode: '20000-000', approximate: undefined },
    ])
    expect(asked().get('text')).toBe('Rua Exemplo, Rio')
    expect(asked().get('filter')).toBe('countrycode:br')
  })

  it('usa o código do Reino Unido para a Inglaterra', async () => {
    fetchMock.mockResolvedValue({ results: [] })
    await searchAddress('High Street, York', 'ENG')
    expect(asked().get('filter')).toBe('countrycode:gb')
  })

  it('avisa quando achou só a cidade', async () => {
    fetchMock.mockResolvedValue({ results: [{ lat: 1, lon: 2, result_type: 'city' }] })
    expect((await searchAddress('Recife'))[0]!.approximate).toBe(true)
  })

  it('nunca escreve a chave no registro de erros', async () => {
    fetchMock.mockRejectedValue(new Error('GET https://api.geoapify.com/v1?apiKey=test-geoapify-key failed'))
    await expect(searchAddress('Rua Exemplo')).rejects.toThrow('não respondeu')
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('test-geoapify-key')
  })

  it('diz quando falta a chave', async () => {
    vi.stubGlobal('useRuntimeConfig', () => ({}))
    await expect(searchAddress('Rua Exemplo')).rejects.toThrow('não está configurada')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
