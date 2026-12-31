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
const savedText = () => insert.mock.calls[0][0][0].bulk_data as string

describe('POST /api/submissions/report', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    foundChurch = churchRow
    insert = vi.fn((rows: object[]) => ({ select: async () => ({ data: rows.map((_, index) => ({ id: index ? `x${index}` : 'x' })), error: null }) }))
    vi.mocked(createClient).mockReturnValue({
      from: (table: string) => table === 'churches'
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: foundChurch, error: null }) }) }) }
        : { insert }
    } as never)
  })

  const worship = {
    churchId: CHURCH_ID,
    target: { kind: 'church', slug: 'trindade', country: 'BR', name: 'Nome vindo do navegador', place: 'Recife, PE, Brasil' },
    part: { id: 'worship', label: 'Como é o domingo' },
    current: 'Tradicional',
    answers: [
      { id: 'worship', question: 'Como costuma ser o domingo', answer: 'Informal', values: ['informal'] },
      { id: 'how', question: 'Como você sabe?', answer: 'Estive lá', values: ['visit'] }
    ],
    page: '/igrejas/brasil/ieab/trindade'
  }

  it('leva o que a página mostra, o que seria o certo e como a pessoa sabe', async () => {
    await expect(send(worship)).resolves.toEqual({ success: true })
    expect(savedText()).toContain([
      'Igreja: Paróquia da Trindade, Recife - PE',
      'Página: https://caminhoanglicano.com.br/igrejas/brasil/ieab/trindade',
      'O que está errado: Como é o domingo',
      'No site hoje: Tradicional',
      '',
      'O que a pessoa escreveu:',
      'Como costuma ser o domingo: Informal',
      'Como você sabe? Estive lá'
    ].join('\n'))
    expect(savedText()).not.toMatch(/segredo@exemplo.com|vindo do navegador/)
    expect(sendTelegramNotification).toHaveBeenCalledWith('church_report', { id: 'x', notices: [expect.objectContaining({ name: 'Paróquia da Trindade' })] })
  })

  it('grava também como dados, com os códigos', async () => {
    await send(worship)
    expect(insert.mock.calls[0][0][0].details).toMatchObject({ version: 1, part: { id: 'worship' }, answers: [{ values: ['informal'] }, { values: ['visit'] }] })
    expect(insert.mock.calls[0][0][0].details).not.toHaveProperty('website')
  })

  it('várias correções juntas: um aviso por correção, uma mensagem só', async () => {
    const languages = { ...worship, part: { id: 'languages', label: 'Idiomas do culto' }, answers: [{ id: 'languages', question: 'Em que línguas?', answer: 'Inglês', values: ['en'] }] }
    await send({ reports: [worship, languages] })
    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert.mock.calls[0][0]).toMatchObject([{ status: 'pending', details: { part: { id: 'worship' } } }, { details: { part: { id: 'languages' } } }])
    expect(sendTelegramNotification).toHaveBeenCalledTimes(1)
    expect(sendTelegramNotification.mock.calls[0][1].notices).toHaveLength(2)
  })

  it('recusa correções de páginas diferentes, vazias ou demais no mesmo envio', async () => {
    for (const reports of [[worship, { ...worship, churchId: null }], [worship, { ...worship, answers: [] }], [], Array(16).fill(worship)])
      await expect(send({ reports })).rejects.toMatchObject({ statusCode: 400 })
    expect(insert).not.toHaveBeenCalled()
  })

  it('não perde o aviso se o banco ainda não tem a coluna dos dados', async () => {
    let first = true
    insert.mockImplementation(() => ({
      select: async () => {
        const refused = first
        first = false
        return refused ? { data: null, error: { code: 'PGRST204' } } : { data: [{ id: 'x' }], error: null }
      }
    }))
    await expect(send(worship)).resolves.toEqual({ success: true })
    expect(insert).toHaveBeenCalledTimes(2)
    expect(insert.mock.calls[1][0][0]).not.toHaveProperty('details')
  })

  it('a página em inglês abre em findanglican.com, e nunca fora do site', async () => {
    await send({ ...worship, churchId: null, lang: 'en', page: '/churches/england/cofe/st-mary-oxford' })
    expect(parseSubmissionNotice(savedText())?.url).toBe('https://findanglican.com/churches/england/cofe/st-mary-oxford')
    insert.mockClear()
    await send({ ...worship, churchId: null, page: '//golpe.example/x' })
    expect(savedText()).not.toContain('golpe')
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
    ['só com o campo, sem dizer o certo', { churchId: CHURCH_ID, field: 'horarios' }],
    ['com resposta vazia', { churchId: CHURCH_ID, answers: [{ id: 'time', question: 'A que horas?', answer: ' ' }] }],
    ['campo que não existe', { churchId: CHURCH_ID, field: 'x', message: 'texto' }],
    ['texto grande demais', { message: 'a'.repeat(2001) }]
  ])('recusa aviso %s', async (_name, body) => {
    await expect(send(body)).rejects.toMatchObject({ statusCode: 400 })
    expect(insert).not.toHaveBeenCalled()
  })

  it('não grava aviso de igreja que não existe', async () => {
    foundChurch = null
    await expect(send({ churchId: CHURCH_ID, field: 'horarios', message: 'domingo às 11h' })).rejects.toMatchObject({ statusCode: 404 })
    expect(insert).not.toHaveBeenCalled()
  })

  it('ignora robôs sem avisar que ignorou', async () => {
    await expect(send({ message: 'compre já', website: 'https://spam.example' })).resolves.toEqual({ success: true })
    expect(insert).not.toHaveBeenCalled()
  })
})
