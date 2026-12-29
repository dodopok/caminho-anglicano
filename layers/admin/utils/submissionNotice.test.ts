import { describe, it, expect } from 'vitest'
import { parseSubmissionNotice } from './submissionNotice'

describe('parseSubmissionNotice', () => {
  it('devolve null para listas de igrejas', () => {
    expect(parseSubmissionNotice('[{"name":"Igreja"}]')).toBeNull()
    expect(parseSubmissionNotice('Jurisdição: IAB\nNome: Igreja')).toBeNull()
    expect(parseSubmissionNotice(null)).toBeNull()
  })

  it('reconhece o formulário antigo de feedback', () => {
    expect(parseSubmissionNotice('TIPO: FEEDBACK DE USUÁRIO\n---\nNome: Ana')).toEqual({
      subject: 'Mensagem de visitante',
      field: undefined,
      url: undefined
    })
  })
})
