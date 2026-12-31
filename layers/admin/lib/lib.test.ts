import { describe, expect, it } from 'vitest'
import type { Church, CountrySummary } from '../../diretorio/lib/types'
import { answersSchema, newChurchSchema, patchSchema } from '../server/utils/panelSchemas'
import { csvCell } from './csv'
import { changesOf, formOf, newChurchOf, patchOf, problemsOf, revert } from './form'
import { noticeOf, sectionOf } from './notice'
import { isSentence, parsePoint, pickPlace, splitAddress } from './place'
import { parseServices, namedServices, parseTimes, parseWeeks, serviceText } from './services'
import { complete, countryOf, formFromSubmission } from './submission'
import { combine, partsOf, rowsOf, rowText } from './group'
import { parseLanguages } from './languages'
import { kindFrom, linkFrom } from './links'
import { suggest } from './suggest'
import type { InboxItem, PanelCountry, ReportDetails } from './types'

const church: Church = {
  number: 1, slug: 'missao', name: 'Missão Santo Agostinho', city: 'Belo Horizonte', region: 'MG', address: 'Rua Zurick, 625', lat: -19.93, lng: -43.98,
  organization: 'ieab', diocese: 'ieab-darj', clergy: ['Rev. Alex'], links: { phone: '+55 31 3413-5855', website: 'https://exemplo.org' }, services: [{ day: 0, time: '10:00' }],
}
const country = {
  country: { code: 'BR', slug: 'brasil', slugEn: 'brazil', names: { pt: 'Brasil', en: 'Brazil' }, coverage: 3 },
  regions: [{ code: 'MG', names: { pt: 'Minas Gerais', en: 'Minas Gerais' } }, { code: 'PE', names: { pt: 'Pernambuco', en: 'Pernambuco' } }],
  organizations: [{ slug: 'ieab', acronym: 'IEAB', names: { pt: 'Igreja Episcopal Anglicana do Brasil', en: 'Episcopal Anglican Church of Brazil' }, answers: {} },
    { slug: 'iab', acronym: 'IAB', names: { pt: 'Igreja Anglicana no Brasil', en: 'Anglican Church in Brazil' }, answers: {} }],
  dioceses: [{ slug: 'iab-recife', organization: 'iab', names: { pt: 'Diocese do Recife', en: 'Diocese of Recife' } }],
  books: [{ code: 'loc_2015', names: { pt: 'LOC da IEAB', en: 'IEAB prayer book' }, language: 'pt-BR' }],
} as PanelCountry
const report = (details: Partial<ReportDetails>): ReportDetails => ({ version: 1, ...details })
const answer = (id: string, ...values: string[]) => ({ id, question: id, answer: values.join(', '), values })
const save = (form: ReturnType<typeof formOf>, source?: string) => patchOf(formOf(church), form, { today: '2026-12-30', source })

describe('horários', () => {
  it('entende as semanas do mês', () => {
    expect(parseWeeks('1º e 3º domingo')).toEqual([1, 3])
    expect(parseWeeks('primeiro e último')).toEqual([1, -1])
    expect(parseWeeks('todos menos o 5º')).toEqual([1, 2, 3, 4])
    expect(parseWeeks('de vez em quando')).toEqual([])
  })
  it('entende horas escritas de vários jeitos', () => {
    expect(parseTimes('9h, 10h30, 19:00 e 7pm')).toEqual(['09:00', '10:30', '19:00', '19:00'])
    expect(parseTimes('Rua 25, número 1020')).toEqual([])
  })
  it('entende o texto do cadastro', () => {
    expect(parseServices('domingo, 10:00\nquarta, 19:30')).toEqual([{ day: 0, time: '10:00' }, { day: 3, time: '19:30' }])
    expect(parseServices('Domingos às 9h e 18h; segundo sábado 17h')).toEqual([{ day: 0, time: '09:00' }, { day: 0, time: '18:00' }, { day: 6, time: '17:00', weeks: [2] }])
    expect(parseServices('Segunda-feira 20h')).toEqual([{ day: 1, time: '20:00' }])
    expect(parseServices('Consulte o Instagram')).toEqual([])
  })
  it('escreve o horário em palavras', () => {
    expect(serviceText({ day: 0, time: '10:00', weeks: [1, 3], label: 'Santa Ceia' })).toBe('1º e 3º domingo, 10:00 (Santa Ceia)')
    expect(serviceText({ day: 5, time: '20:00', weeks: [-1] })).toBe('última sexta, 20:00')
  })
})

describe('ponto no mapa', () => {
  it('lê links e coordenadas coladas', () => {
    const point = { lat: -19.930898, lng: -43.9809319 }
    expect(parsePoint('-19.930898, -43.9809319')).toEqual(point)
    expect(parsePoint('https://www.google.com/maps/place/X/@-19.9,-43.9,17z/data=!3m1!8m2!3d-19.930898!4d-43.9809319')).toEqual(point)
    expect(parsePoint('https://maps.google.com/?q=-19.930898%2C-43.9809319')).toEqual(point)
    expect(parsePoint('perto da praça')).toBeNull()
    expect(parsePoint('120.5, 200.1')).toBeNull()
  })
})

describe('ficha', () => {
  it('sem mexer em nada, nada muda', () => {
    expect(changesOf(formOf(church), formOf(church))).toEqual([])
    expect(save(formOf(church))).toEqual({ patch: {}, answers: {} })
  })
  it('grava só o que mudou, num formato que o servidor aceita, com a fonte', () => {
    const form = formOf(church)
    form.services.push({ day: 3, time: '19:30' })
    form.links.phone = ''
    form.clergy = [' ']
    form.answers.worship = [['blended'], []]
    const { patch, answers } = save(form, 'https://fonte.org/x')
    expect(patch).toEqual({
      services: [{ day: 0, time: '10:00' }, { day: 3, time: '19:30' }], links: { phone: null }, clergy: null,
      origins: { services: 'https://fonte.org/x', contact: 'https://fonte.org/x', clergy: 'https://fonte.org/x' },
    })
    expect(answers).toEqual({ worship: { value: [['blended'], []], sources: ['https://fonte.org/x'] } })
    expect(patchSchema.safeParse(patch).success).toBe(true)
    expect(answersSchema.safeParse(answers).success).toBe(true)
  })
  it('volta uma mudança por vez', () => {
    const form = formOf(church)
    form.name = 'Outro'
    form.lat = 1
    form.answers.marriage = 'man-woman'
    form.links.website = ''
    for (const { key } of changesOf(formOf(church), form)) revert(form, formOf(church), key)
    expect(form).toEqual(formOf(church))
  })
  it('aponta o que impede publicar', () => {
    const form = formOf(church)
    form.links.website = 'exemplo'
    form.name = ''
    expect(problemsOf(form).map(({ key }) => key)).toEqual(['name', 'links.website'])
  })
  it('recusa no servidor o que não é da ficha', () => {
    expect(patchSchema.safeParse({ slug: 'x' }).success).toBe(false)
    expect(patchSchema.safeParse({ links: { website: 'javascript:alert(1)' } }).success).toBe(false)
    expect(patchSchema.safeParse({ lat: 1 }).success).toBe(false)
  })
})

describe('avisos', () => {
  const apply = (details: Partial<ReportDetails>) => suggest(formOf(church), report(details), country)
  it('troca o horário que mudou', () => {
    const { form, notes } = apply({ reason: { id: 'time-changed', label: '' }, answers: [answer('service', '0 10:00'), answer('day', '0'), answer('time', '11:00'), answer('every', 'some'), answer('weeks', '1º e 3º')] })
    expect(form.services).toEqual([{ day: 0, time: '11:00', weeks: [1, 3] }])
    expect(notes).toEqual([])
  })
  it('soma o que faltava e tira o que acabou', () => {
    expect(apply({ reason: { id: 'time-missing', label: '' }, answers: [answer('day', '3'), answer('time', '19:30'), answer('every', 'week')] }).form.services).toHaveLength(2)
    expect(apply({ reason: { id: 'no-service', label: '' }, answers: [answer('ended', '0 10:00')] }).form.services).toEqual([])
  })
  it('marca as posições com os códigos do quiz', () => {
    expect(apply({ part: { id: 'worship', label: '' }, answers: [answer('worship', 'blended'), answer('how', 'online')] }).form.answers.worship).toEqual([['blended'], []])
    expect(apply({ answers: [answer('marriage', 'man-woman')] }).form.answers.marriage).toBe('man-woman')
  })
  it('endereço novo não repete a cidade', () => {
    expect(apply({ reason: { id: 'moved', label: '' }, answers: [answer('address', 'Rua Nova, 10, Belo Horizonte - MG')] }).form.address).toBe('Rua Nova, 10')
  })
  it('jurisdição nova leva a diocese junto', () => {
    const { form } = apply({ reason: { id: 'switched', label: '' }, answers: [answer('organization', 'iab'), answer('diocese', 'Recife')] })
    expect([form.organization, form.diocese]).toEqual(['iab', 'iab-recife'])
  })
  it('só um palpite não muda nada', () => {
    const { form } = apply({ reason: { id: 'time-changed', label: '' }, answers: [{ id: 'clue', question: 'O que você viu?', answer: 'Fui domingo e estava fechado' }] })
    expect(form).toEqual(formOf(church))
  })
  it('repetida leva o endereço da outra', () => {
    expect(apply({ reason: { id: 'duplicate', label: '' }, answers: [answer('twin', 'outra-igreja')] }).twin).toBe('outra-igreja')
  })
  it('lê os avisos antigos, que são só texto', () => {
    const text = 'TIPO: AVISO DE ERRO\n---\nIgreja: Paróquia da Trindade, Porto Alegre - RS\nPágina: https://caminhoanglicano.com.br/igrejas/ieab/paroquia-da-trindade\nO que está errado: Horário\nNo site hoje: Domingo 10h\n\nO que a pessoa escreveu:\nAgora é às 9h, veja https://x.org/a.\n---\nContato: não deixou\nEnviado em: 01/01/2027, 10:00'
    const notice = noticeOf({ text })
    expect(notice).toMatchObject({ title: 'Paróquia da Trindade', place: 'Porto Alegre - RS', part: 'Horário', current: 'Domingo 10h', message: 'Agora é às 9h, veja https://x.org/a.', contact: '', link: 'https://x.org/a' })
    expect(sectionOf({ text }, notice)).toBe('services')
  })
})

describe('cadastros', () => {
  const countries = [{ code: 'BR', names: { pt: 'Brasil', en: 'Brazil' } }, { code: 'US', names: { pt: 'Estados Unidos', en: 'United States' } }] as CountrySummary[]
  it('descobre o país', () => {
    expect(countryOf({ name: 'x', jurisdiction: 'x', address: 'Cidade: New Orleans, Estados Unidos', description: 'País: Estados Unidos. Idioma do culto: inglês.' }, countries)).toBe('US')
    expect(countryOf({ name: 'x', jurisdiction: 'x', address: 'Rua A, 1 - Centro, Recife - PE' }, countries)).toBe('BR')
  })
  it('vira uma ficha que o servidor aceita', () => {
    const form = formFromSubmission({
      name: 'Paróquia do Salvador', jurisdiction: 'IAB', address: 'Rua A, 10 - Boa Vista, Recife - PE, 50050-000, Brasil', schedules: 'domingo, 10:00', pastors: 'Rev. João, Rev. Ana',
      description: 'País: Brasil. Idioma do culto: português. Quem cadastrou: Faço parte da igreja.', instagram: '@salvador',
    }, country)
    expect(form).toMatchObject({ city: 'Recife', region: 'PE', postalCode: '50050-000', organization: 'iab', description: '', clergy: ['Rev. João', 'Rev. Ana'] })
    expect(form.address).toBe('Rua A, 10 - Boa Vista')
    expect(form.links.instagram).toBe('https://www.instagram.com/salvador')
    Object.assign(form, { lat: -8, lng: -34.9 })
    const { data } = newChurchOf(form, '2026-12-30')
    expect(newChurchSchema.safeParse(data).error?.issues).toBeUndefined()
  })
})

describe('cadastro de igreja que já está no site', () => {
  const sent = (over: object = {}) => formFromSubmission({ name: 'Missão Santo Agostinho', jurisdiction: 'IEAB', address: 'Rua Zurick, 625, Belo Horizonte - MG, Brasil', schedules: 'domingo, 10:00', website: 'www.exemplo.org/', ...over }, country)
  const from = formOf(church)
  it('não propõe nada quando a ficha já diz tudo', () => {
    const { form, differs } = complete(from, sent())
    expect([changesOf(from, form), differs]).toEqual([[], []])
  })
  it('completa o que falta e soma o horário novo', () => {
    const { form, differs } = complete(from, sent({ schedules: 'domingo, 10:00\nquarta, 19:30', website: 'https://www.facebook.com/missao' }))
    expect(changesOf(from, form).map(({ key }) => key)).toEqual(['services', 'links.facebook'])
    expect([form.services.length, differs]).toEqual([2, []])
  })
  it('o que contradiz a ficha espera uma escolha', () => {
    const other = sent({ website: 'novo.org' })
    expect(complete(from, other).differs.map(({ key }) => key)).toEqual(['links.website'])
    expect(changesOf(from, complete(from, other).form)).toEqual([])
    expect(complete(from, other, new Set(['links.website'])).form.links.website).toBe('https://novo.org')
  })
  it('entende o endereço inteiro escrito na linha da rua', () => {
    const us = { ...country, country: { ...country.country, code: 'US', names: { pt: 'Estados Unidos', en: 'United States' } }, regions: [{ code: 'VT', names: { pt: 'Vermont', en: 'Vermont' } }] } as PanelCountry
    expect(formFromSubmission({ name: 'x', jurisdiction: 'x', address: '38 Grand Ave., Swanton, VT 05488, Swanton, VT, Estados Unidos', description: 'País: Estados Unidos. Idioma do culto: Inglês.' }, us)).toMatchObject({ address: '38 Grand Ave.', city: 'Swanton', region: 'VT', postalCode: '05488', languages: [] })
  })
})

it('a planilha não executa o que alguém escreveu', () => {
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
  expect(csvCell('+55 31 3413-5855')).toBe('+55 31 3413-5855')
  expect(csvCell(-19.93)).toBe('-19.93')
})

describe('respostas livres viram sugestão', () => {
  it('lê os idiomas escritos em qualquer língua', () => {
    expect(parseLanguages('English')).toEqual({ codes: ['en'], rest: '' })
    expect(parseLanguages('English and Spanish')).toEqual({ codes: ['en', 'es'], rest: '' })
    expect(parseLanguages('Português, inglês e español')).toEqual({ codes: ['pt', 'en', 'es'], rest: '' })
    expect(parseLanguages('en').codes).toEqual(['en'])
    expect(parseLanguages('Deutsch / Mandarin').codes).toEqual(['de', 'zh'])
    expect(parseLanguages('English, Klingon')).toEqual({ codes: ['en'], rest: 'klingon' })
  })
  it('completa o endereço de cada rede', () => {
    expect(linkFrom('youtube', '@graca')).toBe('https://www.youtube.com/@graca')
    expect(linkFrom('instagram', '@igreja.graca')).toBe('https://www.instagram.com/igreja.graca')
    expect(linkFrom('facebook', 'facebook.com/graca')).toBe('https://facebook.com/graca')
    expect(linkFrom('bluesky', '@graca.bsky.social')).toBe('https://bsky.app/profile/graca.bsky.social')
    expect(linkFrom('bluesky', 'graca')).toBe('https://bsky.app/profile/graca.bsky.social')
    expect(linkFrom('bluesky', 'bsky.app/profile/graca.org')).toBe('https://bsky.app/profile/graca.org')
    expect(linkFrom('website', 'exemplo.org')).toBe('https://exemplo.org')
    expect(linkFrom('website', '@graca')).toBe('')
    expect(linkFrom('instagram', 'procure por graça')).toBe('')
  })
  const from = formOf(church)
  const details = (part: string, reason: string, ...answers: Array<[string, string]>): ReportDetails => ({
    version: 1, part: { id: part, label: part }, reason: reason ? { id: reason, label: reason } : null, answers: answers.map(([id, value]) => ({ id, question: id, answer: value, values: [value] })),
  })
  describe('jurisdição escrita à mão', () => {
    const body = (slug: string, acronym: string | undefined, en: string, extra = {}) => ({ slug, acronym, names: { pt: en, en }, answers: {}, ...extra })
    const here = { ...country, organizations: [
      ...country.organizations, body('acna', 'ACNA', 'Anglican Church in North America'), body('amia', 'AMiA', 'Anglican Mission in America'), body('apa', 'APA', 'Anglican Province of America'),
      body('independente', undefined, 'Independent', { independent: true }), body('continuante-independente', undefined, 'Independent Continuing', { independent: true, family: 'continuing' }), body('unconfirmed-us', undefined, 'Church body not confirmed', { independent: true, unconfirmed: true }),
    ] } as PanelCountry
    const read = (text: string, organization = 'unconfirmed-us') => suggest({ ...from, organization, diocese: '' }, details('organization', 'switched', ['organization-other', text]), here)
    it('acha pelo nome ou pela sigla, e as sem jurisdição', () => {
      expect(['Anglican Mission in America (AMiA)', 'the AMIA', 'Independent parish', 'Non-denominational', 'Independent, part of the Continuum'].map((text) => read(text).form.organization)).toEqual(['amia', 'amia', 'independente', 'independente', 'continuante-independente'])
      expect(read('AMiA')).toMatchObject({ notes: [], open: [], understood: true })
    })
    it('não adivinha quando o texto nega, cita duas ou fala de uma tradição', () => {
      for (const text of ['Not part of ACNA', 'ACNA or APA', 'Continuing Anglican / traditional anglican/anglocatholic', 'Igreja do bairro']) {
        const { form, notes, open } = read(text)
        expect([form.organization, notes.length, open]).toEqual(['unconfirmed-us', 1, ['identity']])
      }
      expect(read('Continuing Anglican').notes[0]).toContain('independentes')
    })
    it('a independente que se diz continuante já está certa', () => {
      expect(partsOf({ ...from, organization: 'continuante-independente', diocese: '' }, [{ id: '1', at: '', details: details('organization', 'switched', ['organization-other', 'Continuing Anglican']) }], here)[0]!.state).toBe('same')
    })
  })
  it('lê o nome de cada culto no comentário', () => {
    expect(namedServices('The Wednesday services should read:\n\n5:30 pm Evening Prayer\n6:00 pm Mass')).toEqual([{ day: 3, time: '17:30', label: 'Evening Prayer' }, { day: 3, time: '18:00', label: 'Mass' }])
    expect(namedServices('Wednesday Evening Prayer at 5:30 P.M. & Low Mass at 6:00 P.M.')).toEqual([{ day: 3, time: '17:30', label: 'Evening Prayer' }, { day: 3, time: '18:00', label: 'Low Mass' }])
    expect(namedServices('Quarta: Missa às 19h30', 0)).toEqual([{ day: 3, time: '19:30', label: 'Missa' }])
    expect(namedServices('There is no longer a 9:00 Mass', 0)).toEqual([])
    expect(namedServices('Coffee at 9:00', 0)).toEqual([])
    const week = { ...from, services: [{ day: 3, time: '17:30' }, { day: 3, time: '18:00' }] }
    const { form, notes } = suggest(week, details('schedule', 'time-missing', ['day', '3'], ['time', '18:00'], ['comment', 'The Wednesday services should read:\n\n5:30 pm Evening Prayer\n6:00 pm Mass']), country)
    expect([form.services, notes]).toEqual([[{ day: 3, time: '17:30', label: 'Evening Prayer' }, { day: 3, time: '18:00', label: 'Mass' }], []])
  })
  it('usa o nome do culto que a pessoa disse', () => {
    expect(suggest(from, details('schedule', 'time-missing', ['day', '3'], ['time', '07:00'], ['label', 'Morning Prayer']), country).form.services).toContainEqual({ day: 3, time: '07:00', label: 'Morning Prayer' })
  })
  it('reconhece a rede de quem marcou "Outra opção"', () => {
    const url = 'https://bsky.app/profile/graca.bsky.social'
    expect(kindFrom('Bluesky', 'graca')).toBe('bluesky')
    expect(kindFrom('', 'https://www.facebook.com/graca')).toBe('facebook')
    expect(kindFrom('TikTok', 'https://tiktok.com/@graca')).toBeUndefined()
    const { form, notes } = suggest(from, details('contact', 'contact-missing', ['kind', ''], ['kind-other', 'Bluesky'], ['contact', url]), country)
    expect([form.links.bluesky, notes]).toEqual([url, []])
    expect(patchSchema.safeParse({ links: { bluesky: url } }).success).toBe(true)
  })
  it('separa o clero escrito em inglês', () => {
    expect(suggest(from, details('clergy', '', ['clergy', 'Rev. Dr. Emily Stone, Rev. Ron Stone and Rev. Aaron Hill']), country).form.clergy).toEqual(['Rev. Dr. Emily Stone', 'Rev. Ron Stone', 'Rev. Aaron Hill'])
  })

  describe('endereço', () => {
    const regions = [['UT', 'Utah'], ['MI', 'Michigan'], ['TX', 'Texas'], ['NY', 'Nova York', 'New York'], ['IL', 'Illinois'], ['MG', 'Minas Gerais'], ['WA', 'Washington']].map(([code, pt, en]) => ({ code, names: { pt, en: en ?? pt } })) as PanelCountry['regions']
    it('separa rua, cidade, estado e código postal', () => {
      expect(splitAddress('2141 Porter SW\nWyoming, MI 49509', regions, 'Grand Rapids')).toEqual({ address: '2141 Porter SW', city: 'Wyoming', region: 'MI', postalCode: '49509' })
      expect(splitAddress('7136 S 1700 E, Cottonwood Heights, UT 84121, USA', regions, 'Salt Lake City')).toEqual({ address: '7136 S 1700 E', city: 'Cottonwood Heights', region: 'UT', postalCode: '84121' })
      expect(splitAddress('515 S Wheaton Ave Wheaton, IL', regions, 'Wheaton')).toEqual({ address: '515 S Wheaton Ave', city: 'Wheaton', region: 'IL' })
      expect(splitAddress('1 Main St, New York, New York 10001', regions)).toEqual({ address: '1 Main St', city: 'New York', region: 'NY', postalCode: '10001' })
      expect(splitAddress('Rua Nova, 10 - Centro, Belo Horizonte - MG, 30140-000', regions, 'Belo Horizonte')).toEqual({ address: 'Rua Nova, 10 - Centro', city: 'Belo Horizonte', region: 'MG', postalCode: '30140-000' })
      expect(splitAddress('Rua Nova, 10', regions, 'Recife')).toEqual({ address: 'Rua Nova, 10' })
      expect(splitAddress('Rua Minas Gerais', regions, 'Recife')).toEqual({ address: 'Rua Minas Gerais' })
      expect(splitAddress('1 Main St, New York', regions, 'New York')).toEqual({ address: '1 Main St', city: 'New York' })
      expect(splitAddress('12345 Old Mill Rd', regions)).toEqual({ address: '12345 Old Mill Rd' })
    })
    it('não toma uma frase por endereço', () => {
      expect(isSentence('I’m not aware of any church like this around here')).toBe(true)
      expect(isSentence('We moved to the school at 10 Main St')).toBe(true)
      expect(isSentence('1313 I Street NW, Washington, DC 20005')).toBe(false)
      expect(suggest(from, details('place', 'moved', ['address', 'I’m not aware of any church like this around here']), country).form).toEqual(from)
    })
    it('ponto errado com o endereço escrito procura o ponto', () => {
      const read = suggest(from, details('place', 'wrong-pin', ['place', 'Rua Nova, 10, Belo Horizonte - MG']), country)
      expect([read.seek, read.form.address, read.notes]).toEqual([true, 'Rua Nova, 10', []])
    })
    it('só fica com o lugar que é mesmo o endereço', () => {
      const form = { ...from, address: '7136 S 1700 E', city: 'Cottonwood Heights', postalCode: '84121', lat: 40.76, lng: -111.89, unplaced: false }
      const right = { lat: 40.62, lng: -111.84, label: '7136 South 1700 East, Cottonwood Heights', city: 'Cottonwood Heights' }
      expect(pickPlace([{ ...right, label: 'South 1700 East, Cottonwood Heights' }, right], form)).toBe(right)
      expect(pickPlace([{ ...right, label: '7136 Union Park Avenue, Cottonwood Heights' }], form)).toBeUndefined()
      expect(pickPlace([{ ...right, approximate: true }], form)).toBeUndefined()
      expect(pickPlace([{ ...right, city: 'Boise', lat: 43.6, lng: -116.2 }], form)).toBeUndefined()
    })
  })
  it('não troca a diocese por outra de nome parecido', () => {
    const us = { ...country, dioceses: [{ slug: 'acna-south', organization: 'acna', names: { pt: 'South', en: 'South' } }] } as unknown as PanelCountry
    const read = (name: string) => suggest(from, details('organization', 'switched', ['organization', 'acna'], ['diocese', name]), us)
    expect(read('Anglican Diocese of the South').form.diocese).toBe('acna-south')
    expect(read('Anglican Diocese of the Mid-South').form.diocese).toBe('')
    expect(read('Anglican Diocese of the Mid-South').notes[0]).toContain('Mid-South')
  })
  it('entende como é o domingo e pede para conferir', () => {
    const { form, notes } = suggest(from, details('worship', '', ['worship-other', 'Solemn service with vestments and traditional hymns']), country)
    expect(form.answers.worship).toEqual([['solemn', 'traditional'], []])
    expect(notes).toHaveLength(1)
  })
  it('avisa do horário que só aparece no comentário', () => {
    expect(suggest(from, details('schedule', 'time-missing', ['day', '0'], ['time', '11:30'], ['comment', 'English at 11:30am, Spanish at 9:30am']), country).notes[0]).toContain('9:30am')
    expect(suggest(from, details('schedule', 'time-missing', ['day', '0'], ['time', '11:30'], ['comment', 'Always at 11:30am']), country).notes).toEqual([])
  })

  describe('vários avisos da mesma igreja', () => {
    const report = (id: string, body: ReportDetails) => ({ id, at: `2026-12-31T13:0${id}:00Z`, details: body })
    const parts = partsOf(from, [
      report('1', details('languages', '', ['languages', 'English'])),
      report('2', details('contact', 'contact-missing', ['kind', 'youtube'], ['contact', '@graca'])),
      report('3', details('schedule', 'time-missing', ['day', '3'], ['time', '19:30'])),
      report('4', details('schedule', 'time-missing', ['day', '0'], ['time', '10:00'])),
      report('5', details('contact', 'contact-missing', ['kind', 'clergy'], ['contact', 'rev@exemplo.org'])),
      report('6', details('languages', '', ['languages', 'Spanish'])),
    ], country)
    it('diz o que cada um muda', () => expect(parts.map((part) => part.state)).toEqual(['change', 'change', 'change', 'same', 'read', 'change']))
    it('junta tudo numa ficha, e avisa onde discordam', () => {
      const { form, notes } = combine(from, parts, country)
      expect(form.links.youtube).toBe('https://www.youtube.com/@graca')
      expect(form.services).toHaveLength(2)
      expect(form.languages).toEqual(['es'])
      expect(notes.some((note) => note.startsWith('Respostas diferentes em Idiomas'))).toBe(true)
      expect(combine(from, parts.slice(0, 1), country).form.links.youtube).toBe('')
    })
  })

  it('a caixa tem uma linha por igreja, e os cadastros continuam separados', () => {
    const item = (id: string, over: object) => ({ id, source: 'report', kind: 'report', status: 'pending', at: '', body: { text: '', details: details(`parte ${id}`, '') }, church: { id: 'c', slug: 's', name: 'Graça', country: 'BR' }, ...over }) as unknown as InboxItem
    const rows = rowsOf([item('1', {}), item('2', { church: { id: 'd', slug: 'd', name: 'Outra', country: 'BR' } }), item('3', {}), item('4', { status: 'approved', event: { id: 9 } }), item('5', { status: 'approved', event: { id: 9 } })])
    expect(rows.map((row) => row.items.map((entry) => entry.id))).toEqual([['1', '3'], ['2'], ['4', '5']])
    expect(rowText(rows[0]!)).toMatchObject({ title: 'Graça', line: 'parte 1, parte 3' })
  })
})
