import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import { parseSubmissionNotice } from '../../../../admin/utils/submissionNotice'

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }))
vi.mock('~/layers/admin/server/utils/rateLimit', () => ({ rateLimit: vi.fn(), RateLimits: {} }))
const sendTelegramNotification = vi.fn().mockResolvedValue(undefined)
vi.mock('~/layers/admin/server/utils/telegram', () => ({ sendTelegramNotification }))

const g = globalThis as Record<string, unknown>
g.defineEventHandler = <T>(handler: T) => handler
g.useRuntimeConfig = () => ({ public: { supabaseUrl: 'https://test.supabase.co' }, supabaseServiceKey: 'k' })
g.createError = (error: object) => Object.assign(new Error('http'), error)

const CHURCH_ID = '02eb008c-e324-4760-b267-bb6b04668dd6'
const churchRow = {
  id: CHURCH_ID,
  name: 'Paróquia da Trindade',
  slug: 'paroquia-da-trindade',
  city: 'Recife',
  state: 'PE',
  address: 'Rua A, 10',
  schedules: [{ day: 'Domingo', time: '10h' }],
  pastors: [],
  responsible_email: 'segredo@exemplo.com',
  jurisdiction: { slug: 'IEAB', name: 'IEAB' }
}

let insert: ReturnType<typeof vi.fn>
let foundChurch: object | null

async function send(body: object) {
  g.readBody = async () => body
  const handler = (await import('./report.post')).default as unknown as (event: H3Event) => Promise<unknown>
  return handler({ waitUntil: vi.fn() } as unknown as H3Event)
}
const savedText = () => insert.mock.calls[0][0].bulk_data as string

describe('POST /api/submissions/report', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    foundChurch = churchRow
    insert = vi.fn(() => ({ select: () => ({ single: async () => ({ data: { id: 'x', bulk_data: '' }, error: null }) }) }))
    vi.mocked(createClient).mockReturnValue({
      from: (table: string) => table === 'churches'
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: foundChurch, error: null }) }) }) }
        : { insert }
    } as never)
  })

  it('aceita só o campo errado, sem texto, nome nem e-mail', async () => {
    await expect(send({ churchId: CHURCH_ID, field: 'horarios' })).resolves.toEqual({ success: true })
    expect(savedText()).toContain('O que está errado: Horários dos cultos')
    expect(savedText()).toContain('No site hoje: Domingo às 10h')
    expect(savedText()).not.toContain('segredo@exemplo.com')
    expect(sendTelegramNotification).toHaveBeenCalledWith('church_report', expect.anything())
  })

  it('chega ao painel com a igreja, o campo e a página', async () => {
    await send({ churchId: CHURCH_ID, field: 'endereco', message: 'Igreja: outra\nPágina: https://golpe.example' })
    expect(parseSubmissionNotice(savedText())).toEqual({
      subject: 'Paróquia da Trindade, Recife - PE',
      field: 'Endereço ou mapa',
      url: 'https://caminhoanglicano.com.br/igrejas/ieab/paroquia-da-trindade'
    })
  })

  it('aceita um aviso sobre o site, sem igreja', async () => {
    await send({ message: 'O mapa não abre', page: '/localizador' })
    expect(parseSubmissionNotice(savedText())).toMatchObject({
      subject: 'O site em geral',
      url: 'https://caminhoanglicano.com.br/localizador'
    })
  })

  it.each([
    ['vazio', {}],
    ['"outra coisa" sem dizer o quê', { churchId: CHURCH_ID, field: 'outro' }],
    ['campo que não existe', { churchId: CHURCH_ID, field: 'x', message: 'texto' }],
    ['texto grande demais', { message: 'a'.repeat(2001) }]
  ])('recusa aviso %s', async (_name, body) => {
    await expect(send(body)).rejects.toMatchObject({ statusCode: 400 })
    expect(insert).not.toHaveBeenCalled()
  })

  it('não grava aviso de igreja que não existe', async () => {
    foundChurch = null
    await expect(send({ churchId: CHURCH_ID, field: 'horarios' })).rejects.toMatchObject({ statusCode: 404 })
    expect(insert).not.toHaveBeenCalled()
  })

  it('ignora robôs sem avisar que ignorou', async () => {
    await expect(send({ message: 'compre já', website: 'https://spam.example' })).resolves.toEqual({ success: true })
    expect(insert).not.toHaveBeenCalled()
  })
})
