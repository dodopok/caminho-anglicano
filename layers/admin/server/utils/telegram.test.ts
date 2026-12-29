import { describe, it, expect } from 'vitest'
import { formatMessage } from './telegram'

describe('mensagens do Telegram', () => {
  it('escapa o que o Telegram leria como HTML', () => {
    const message = formatMessage('church_submission', { id: '1', name: 'São Pedro & São Paulo <teste>' })
    expect(message).toContain('São Pedro &amp; São Paulo &lt;teste&gt;')
  })

  it('leva tudo o que a pessoa preencheu, e só isso', () => {
    const message = formatMessage('church_submission', {
      id: '1',
      name: 'Christ Church',
      jurisdiction: 'Outra: Diocese of the Living Word',
      address: 'Cidade: New Orleans, LA, Estados Unidos',
      schedules: 'domingo, 08:00\nquarta, 19:00',
      description: 'País: Estados Unidos. Idioma do culto: Inglês.',
      pastors: null,
      responsible_email: 'pessoa@example.org',
      website: 'https://example.org',
      instagram: null,
    })
    for (const text of ['Outra: Diocese of the Living Word', 'New Orleans, LA', 'domingo, 08:00\nquarta, 19:00', 'Idioma do culto: Inglês', 'pessoa@example.org', 'https://example.org'])
      expect(message).toContain(text)
    expect(message).not.toMatch(/N\/A|Clero|undefined|null/)
  })

  it('manda o aviso de erro inteiro, sem o cabeçalho interno', () => {
    const message = formatMessage('church_report', {
      id: '1',
      bulk_data: 'TIPO: AVISO DE ERRO\n---\nIgreja: Trindade, Recife - PE\nO que está errado: Clero'
    })
    expect(message).toContain('Igreja: Trindade, Recife - PE')
    expect(message).not.toContain('TIPO:')
  })

  it('cabe no limite do Telegram', () => {
    const message = formatMessage('church_report', { id: '1', bulk_data: `TIPO: X\n---\n${'a'.repeat(9000)}` })
    expect(message.length).toBeLessThan(4096)
    const long = '&'.repeat(9000)
    const everything = formatMessage('church_submission', {
      id: '1', name: long, jurisdiction: long, address: long, schedules: long, pastors: long, description: long, website: long, responsible_email: long
    })
    // O Telegram conta "&amp;" como um caractere só.
    expect(everything.replaceAll('&amp;', '&').length).toBeLessThan(4096)
  })
})
