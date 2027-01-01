import { describe, expect, it } from 'vitest'
import { churchBody, newDraft, validEmail, withService } from '../lib/add-church'
import { howOf, missingFrom, questionsFor, reasonsFor, reportBody, requestBody, subjectOf, type ReportDraft, type ReportField, type ReportTarget, wholePage, withoutHow } from '../lib/report'
import { textFor } from '../lib/text'
import { directory } from './fixtures'

const item = directory.items[0]!
const pt = textFor('pt')
const draft = (over: Partial<ReportDraft>): ReportDraft => ({ field: 'schedule', item, reason: '', values: {}, ...over })
const asked = (over: Partial<ReportDraft>) => questionsFor(draft(over), directory, pt, 'pt')
const missing = (over: Partial<ReportDraft>) => missingFrom(asked(over), over.values ?? {})
const sent = (over: Partial<ReportDraft>, lang: 'pt' | 'en' = 'pt') => reportBody(draft(over), directory, '/igrejas/brasil/iab/x', lang, pt)

describe('aviso de erro', () => {
  it('em nenhum campo dá para enviar sem dizer nada', () => {
    const organization = [...directory.organizations.values()][0]!
    const targets: ReportTarget[] = Object.keys(pt.report.fields).flatMap((field) => [
      { field: field as ReportField, item },
      { field: field as ReportField, item: { ...item, services: [] } },
      { field: field as ReportField, organization },
    ])
    for (const lang of ['pt', 'en'] as const) {
      const t = textFor(lang)
      for (const target of targets) {
        const reasons = reasonsFor(target, t).map((reason) => reason.value)
        for (const reason of reasons.length ? reasons : ['']) {
          if (subjectOf(target.field, reason)) continue
          const questions = questionsFor({ ...target, reason, values: {} }, directory, t, lang)
          expect(missingFrom(questions, {}).length, `${target.field}/${reason}`).toBeGreaterThan(0)
          expect(
            questions.every((question) => question.label && (question.options?.every((option) => option.label) ?? true)),
            `${target.field}/${reason}`,
          ).toBe(true)
        }
      }
    }
  })

  it('no estilo de culto pergunta como é, com as opções do quiz, e como a pessoa sabe', () => {
    expect(missing({ field: 'worship' })).toEqual(['worship', 'how'])
    expect(missing({ field: 'worship', values: { worship: ['blended'], how: ['online'] } })).toEqual(['link'])
    const body = sent({ field: 'worship', values: { worship: ['blended'], how: ['online'], link: ['https://exemplo.org'] } })
    expect(body).toMatchObject({
      churchId: 'c1',
      target: { kind: 'church', slug: item.slug, country: 'BR', name: item.name },
      part: { id: 'worship', label: 'Como é o domingo' },
      reason: null,
      lang: 'pt',
      page: '/igrejas/brasil/iab/x',
      website: '',
    })
    expect(body.answers).toEqual([
      { id: 'worship', question: pt.topics.worship, answer: 'Litúrgico com música atual', values: ['blended'] },
      { id: 'how', question: pt.report.ask.how, answer: 'Vi na internet', values: ['online'] },
      { id: 'link', question: pt.report.ask.link, answer: 'https://exemplo.org', values: ['https://exemplo.org'] },
    ])
  })

  it('os idiomas são botões, com os códigos, e dá para escrever outro', () => {
    const [languages] = asked({ field: 'languages' })
    expect(languages).toMatchObject({ kind: 'chips' })
    expect(languages!.options?.map((option) => option.value)).toEqual(expect.arrayContaining(['en', 'es', 'pt', 'fr', 'more']))
    expect(missing({ field: 'languages', values: { languages: ['en', 'more'], how: ['member'] } })).toEqual(['languages-other'])
    const body = sent({ field: 'languages', values: { languages: ['en', 'more'], 'languages-other': ['tagalo'], how: ['member'] } })
    expect(body.answers.slice(0, 2)).toMatchObject([{ id: 'languages', answer: 'Inglês', values: ['en'] }, { id: 'languages-other', question: pt.report.ask.languages, values: ['tagalo'] }])
  })

  it('numa segunda correção não pergunta de novo como a pessoa sabe, mas a resposta vai junto', () => {
    const known = howOf({ worship: ['blended'], how: ['online'], link: ['https://exemplo.org'] })
    const values = { ...known, languages: ['en', 'fr'] }
    expect(withoutHow(asked({ field: 'languages', values }), known).map((question) => question.id)).toEqual(['languages', 'comment'])
    expect(sent({ field: 'languages', values }).answers.map((answer) => answer.id)).toEqual(['languages', 'how', 'link'])
    expect(howOf({ worship: ['blended'] })).toEqual({})
    expect(wholePage({ field: 'languages', item }).field).toBe('church')
  })

  it('quem não se vê nas opções escreve a sua', () => {
    expect(missing({ field: 'worship', values: { worship: ['other'], how: ['member'] } })).toEqual(['worship-other'])
    const { answers } = sent({ field: 'worship', values: { worship: ['other'], 'worship-other': ['Sem banda, só coral'], how: ['member'] } })
    expect(answers[0]).toMatchObject({ id: 'worship-other', question: pt.topics.worship, answer: 'Sem banda, só coral' })
  })

  it('no horário que mudou pede qual culto, o dia e a hora, e já traz o dia de hoje', () => {
    const values = { service: ['0 10:00'], time: ['11:00'], how: ['visit'] }
    expect(missing({ reason: 'time-changed' })).toEqual(['service', 'day', 'time', 'how'])
    expect(missing({ reason: 'time-changed', values })).toEqual([])
    const { answers, reason, current } = sent({ reason: 'time-changed', values }, 'en')
    expect(reason).toEqual({ id: 'time-changed', label: 'O horário mudou' })
    expect(current).toBe('Domingo 10:00 e 18:00')
    expect(answers.map((entry) => entry.answer)).toEqual(['Dom 10:00', 'Dom', '11:00', 'Toda semana', 'Estive lá'])
  })

  it('o nome do culto é opcional, e vai no aviso', () => {
    const values = { day: ['3'], time: ['18:00'], how: ['member'] }
    expect(missing({ reason: 'time-missing', values })).toEqual([])
    expect(sent({ reason: 'time-missing', values: { ...values, label: ['Missa'] } }).answers).toContainEqual(expect.objectContaining({ id: 'label', answer: 'Missa' }))
  })

  it('quem não sabe o certo conta o que viu', () => {
    expect(missing({ field: 'address', reason: 'moved', values: { unknown: ['yes'] } })).toEqual(['clue'])
    expect(missing({ field: 'address', reason: 'moved', values: { unknown: ['yes'], clue: ['Placa de aluga-se na porta'] } })).toEqual([])
  })

  it('devolver o que a página já mostra não é correção', () => {
    expect(missing({ field: 'church', reason: 'name', values: { how: ['member'] } })).toEqual(['name'])
    expect(missing({ field: 'church', reason: 'name', values: { how: ['member'], name: ['Paróquia do Divino'] } })).toEqual([])
  })

  it('na mesma jurisdição, precisa dizer a diocese', () => {
    const values = { organization: ['iab'], how: ['member'] }
    expect(missing({ field: 'organization', reason: 'switched', values })).toEqual(['diocese'])
    expect(missing({ field: 'organization', reason: 'switched', values: { ...values, organization: ['ieab'] } })).toEqual([])
  })

  it('oferece as vizinhas quando a igreja está repetida', () => {
    const [twin] = asked({ field: 'church', reason: 'duplicate' })
    expect(twin!.options?.map((option) => option.label)).toEqual(['Catedral da Santíssima Trindade', pt.report.ask.other])
  })

  it('diz de quem é quando a igreja não está no painel', () => {
    const outside = { ...item, church: { ...item.church!, fromSite: false } }
    const body = sent({ field: 'address', item: outside, reason: 'moved', values: { address: ['Rua Nova, 1'], how: ['member'] } }, 'en')
    expect(body).toMatchObject({ churchId: null, lang: 'en', target: { name: item.name } })
  })

  it('o pedido livre segue o mesmo formato', () => {
    const body = requestBody({ kind: 'remove', about: ' São Pedro ', message: 'Fechou em 2020', source: '', contact: '' }, '/x', 'pt', pt)
    expect(body.part.label).toBe('Pedido: Tirar a igreja do site')
    expect(body.target.name).toBe('São Pedro')
    expect(body.answers).toHaveLength(1)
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
