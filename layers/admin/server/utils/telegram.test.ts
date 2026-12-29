import { describe, it, expect } from 'vitest'
import { formatMessage } from './telegram'

describe('mensagens do Telegram', () => {
  it('escapa o que o Telegram leria como HTML', () => {
    const message = formatMessage('church_submission', { id: '1', name: 'São Pedro & São Paulo <teste>' })
    expect(message).toContain('São Pedro &amp; São Paulo &lt;teste&gt;')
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
  })
})
