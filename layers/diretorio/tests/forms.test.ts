import { describe, expect, it } from 'vitest'
import { churchBody, newDraft, validEmail, withService } from '../lib/add-church'
import { reasonsFor, reportBody } from '../lib/report'
import { textFor } from '../lib/text'
import { directory } from './fixtures'

const item = directory.items[0]!

describe('aviso de erro', () => {
  it('liga o aviso à igreja que existe no painel', () => {
    const body = reportBody({ field: 'schedule', item, reason: 'time', detail: 'domingo, 19:00' }, '/igrejas/iab/x', 'pt', textFor('pt'))
    expect(body).toMatchObject({ churchId: 'c1', field: 'horarios', page: '/igrejas/iab/x', website: '' })
    expect(body.message).toContain('domingo, 19:00')
  })

  it('diz de quem é quando a igreja não está no painel', () => {
    const outside = { ...item, church: { ...item.church!, fromSite: false } }
    const body = reportBody({ field: 'address', item: outside, reason: 'moved' }, '/x', 'en', textFor('pt'))
    expect(body.churchId).toBeNull()
    expect(body.message).toContain(`Sobre: ${item.name}`)
    expect(body.message).toContain('versão em inglês')
  })

  it('tem motivos para todos os campos, nos dois idiomas', () => {
    for (const lang of ['pt', 'en'] as const) {
      const t = textFor(lang)
      for (const field of Object.keys(t.report.fields) as Array<Parameters<typeof reasonsFor>[0]['field']>) {
        const reasons = reasonsFor({ field, item }, t)
        expect(reasons.length, field).toBeGreaterThan(0)
        expect(
          reasons.every((reason) => reason.label),
          field,
        ).toBe(true)
      }
    }
  })
})

describe('cadastro de igreja', () => {
  it('monta o corpo que o painel já recebe', () => {
    const draft = {
      ...newDraft('PT', 'en'),
      name: ' St James ',
      city: 'Porto',
      address: 'Largo da Maternidade',
      website: 'https://instagram.com/stjames',
      services: withService(withService([], 3, '19:00'), 0, '11:00'),
    }
    const body = churchBody(draft, ' a@b.pt ', { country: 'Portugal' }, 'en', textFor('pt'))
    expect(body).toMatchObject({
      name: 'St James',
      address: 'Largo da Maternidade, Porto, Portugal',
      jurisdiction: 'Não sei',
      responsibleEmail: 'a@b.pt',
      instagram: 'https://instagram.com/stjames',
      schedules: 'domingo, 11:00\nquarta, 19:00',
    })
    expect(body).not.toHaveProperty('website')
  })

  it('leva o nome da jurisdição que não está na lista', () => {
    const draft = { ...newDraft('US', 'en'), name: 'Christ Church', city: 'New Orleans', organization: 'other' }
    const jurisdictionOf = (otherOrganization: string) =>
      churchBody({ ...draft, otherOrganization }, 'a@b.us', { country: 'Estados Unidos' }, 'en', textFor('pt')).jurisdiction
    expect(jurisdictionOf(' Diocese of the Living Word ')).toBe('Outra: Diocese of the Living Word')
    expect(jurisdictionOf('')).toBe('Outra')
  })

  it('confere o e-mail e não repete horário', () => {
    expect(validEmail('a@b.pt')).toBe(true)
    expect(validEmail('a@b')).toBe(false)
    expect(withService([[0, '10:00']], 0, '10:00')).toHaveLength(1)
  })
})
