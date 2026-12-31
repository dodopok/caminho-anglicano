import { describe, it, expect } from 'vitest'
import type { ReportNotice } from '~/layers/localizador/server/utils/churchReport'
import { buildMessage } from './telegram'

const report: ReportNotice = {
  name: 'Missão São João & São Pedro',
  place: 'Belo Horizonte - MG',
  url: 'https://caminhoanglicano.com.br/igrejas/brasil/ieab/sao-joao',
  part: 'Como é o domingo',
  reason: '',
  current: 'Tradicional',
  answers: [
    { id: 'worship', question: 'Como costuma ser o domingo', answer: 'Litúrgico com música atual' },
    { id: 'how', question: 'Como você sabe?', answer: 'Faço parte dela' }
  ],
  message: '',
  contact: '',
  english: false,
  sentAt: '29/12/2026, 22:57'
}

/** O Telegram conta "&amp;" como um caractere só. */
const sizeOf = (text: string) => text.replaceAll('&amp;', '&').length

describe('mensagens do Telegram', () => {
  it('o aviso de erro separa o que o site mostra do que a pessoa diz ser o certo', () => {
    const { text, buttons } = buildMessage('church_report', { id: '1', notices: [report] })
    expect(text).toBe([
      '⚑ <b>Aviso de erro: Como é o domingo</b>',
      '<b>Missão São João &amp; São Pedro</b>\nBelo Horizonte - MG',
      '<b>Hoje no site</b>\nTradicional',
      '✅ <b>Como costuma ser o domingo</b>\nLitúrgico com música atual',
      '<b>Como você sabe?</b>\nFaço parte dela',
      '<b>Contato</b>\nNão deixou',
      '<i>29/12/2026, 22:57</i>'
    ].join('\n\n'))
    expect(buttons.map((button) => button.text)).toEqual(['Ver a página', 'Abrir no painel'])
    expect(buttons[1]!.url).toBe('https://caminhoanglicano.com.br/portal-do-douglas/caixa/1')
  })

  it('várias correções da mesma página chegam numa mensagem só', () => {
    const { text, buttons } = buildMessage('church_report', { id: '7', notices: [
      report,
      { ...report, part: 'Horários', reason: 'O horário mudou', current: 'Domingo, 10h\nQuarta, 19h', answers: [{ id: 'time', question: 'A que horas?', answer: '11:00' }, { id: 'comment', question: 'Quer explicar?', answer: 'Desde maio' }, report.answers[1]!] }
    ] })
    expect(text).toBe([
      '⚑ <b>2 correções da mesma página</b>',
      '<b>Missão São João &amp; São Pedro</b>\nBelo Horizonte - MG',
      '<b>1. Como é o domingo</b>\nHoje: Tradicional\n✅ Litúrgico com música atual',
      '<b>2. Horários: O horário mudou</b>\nHoje: Domingo, 10h, Quarta, 19h\n✅ 11:00 · Desde maio',
      '<b>Como você sabe?</b>\nFaço parte dela',
      '<b>Contato</b>\nNão deixou',
      '<i>29/12/2026, 22:57</i>'
    ].join('\n\n'))
    expect(buttons[1]!.url).toContain('/caixa/7')
  })

  it('o aviso sobre o site, sem igreja, também chega', () => {
    const { text, buttons } = buildMessage('church_report', { id: '1', notices: [{ ...report, name: '', place: '', url: '', part: '', current: '', answers: [], message: 'O mapa <não> abre' }] })
    expect(text).toContain('Sobre o site em geral')
    expect(text).toContain('O mapa &lt;não&gt; abre')
    expect(buttons).toHaveLength(1)
  })

  it('a igreja nova leva o que foi preenchido e diz o que faltou', () => {
    const { text } = buildMessage('church_submission', {
      id: '1',
      name: 'Christ Church',
      jurisdiction: 'Outra: Diocese of the Living Word',
      address: 'Cidade: New Orleans, LA, Estados Unidos',
      schedules: 'domingo, 08:00\nquarta, 19:00',
      description: 'País: Estados Unidos. Idioma do culto: Inglês.',
      pastors: null,
      responsible_email: 'pessoa@example.org',
      website: 'https://example.org',
      instagram: null
    })
    for (const part of ['Outra: Diocese of the Living Word', 'New Orleans, LA', 'domingo, 08:00\nquarta, 19:00', 'Idioma do culto: Inglês', 'pessoa@example.org', 'https://example.org'])
      expect(text).toContain(part)
    expect(text).toContain('<b>Não preencheu</b>\nclero')
    expect(text).not.toMatch(/undefined|null/)
  })

  it('cabe no limite do Telegram', () => {
    const long = '&'.repeat(9000)
    const answers = Array.from({ length: 16 }, () => ({ id: 'x', question: 'Qual?', answer: long }))
    const messages = [
      buildMessage('church_report', { id: '1', notices: [{ ...report, name: long, current: long, message: long, answers }] }),
      buildMessage('church_submission', { id: '1', name: long, jurisdiction: long, address: long, schedules: long, pastors: long, description: long, website: long, responsible_email: long }),
      buildMessage('bulk_submission', { id: '1', bulk_data: long })
    ]
    for (const { text } of messages) expect(sizeOf(text)).toBeLessThan(4096)
    expect(messages[0]!.text).toContain('O resto está no painel')
  })
})
