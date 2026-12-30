import { describe, expect, it } from 'vitest'
import { aboutDiocese, aboutOrganization, aboutPlace } from '../lib/about'
import { createDirectory } from '../lib/directory'
import { churchLinks, directionsTo, homeSummary } from '../lib/seo'
import type { Church } from '../lib/types'
import { brazil, church } from './fixtures'

const item = (over: Partial<Church>) => createDirectory({ ...brazil, churches: [church(over)] }, 'pt').items[0]!
const destination = (over: Partial<Church>) => new URL(directionsTo(item(over), 'Brasil')).searchParams.get('destination')

describe('como chegar', () => {
  it('com rua e número, manda o nome e o endereço inteiro, sem repetir a cidade', () => {
    expect(
      destination({
        name: 'Igreja Anglicana Porto',
        address: 'Rua dos Heliotrópios, 35 - Mirandópolis',
        postalCode: '04049-000',
        city: 'São Paulo',
        region: 'SP',
      }),
    ).toBe('Igreja Anglicana Porto, Rua dos Heliotrópios, 35 - Mirandópolis, São Paulo, SP, 04049-000, Brasil')
    expect(
      destination({ address: 'Rua Dom Cabral, 156, Ipiranga, Belo Horizonte - MG, 31160-150', postalCode: '31845-060', city: 'Belo Horizonte', region: 'MG' }),
    ).toBe('Paróquia do Espírito Santo, Rua Dom Cabral, 156, Ipiranga, Belo Horizonte - MG, 31160-150, Brasil')
  })

  it('sem número, vale o ponto do mapa, a não ser que ele seja aproximado', () => {
    expect(destination({ address: 'R. Dois - Muribeca' })).toBe('-8.06,-34.89')
    expect(destination({ address: 'R. Dois - Muribeca', postalCode: undefined, approximate: true })).toBe(
      'Paróquia do Espírito Santo, R. Dois - Muribeca, Recife, PE, Brasil',
    )
    expect(destination({ address: undefined, approximate: true })).toBe('-8.06,-34.89')
  })

  it('o código do Google vai sem o nome da igreja', () => {
    expect(destination({ address: '7X5G+PW', postalCode: undefined })).toBe('7X5G+PW, Recife, PE, Brasil')
  })
})

describe('contato', () => {
  it('reconhece a rede posta no lugar do site e não repete', () => {
    const kinds = (links: Church['links']) => churchLinks(item({ links }), 'Site').map((link) => `${link.kind}: ${link.name}`)
    expect(kinds({ website: 'https://www.facebook.com/igreja', instagram: '@igreja' })).toEqual(['instagram: Instagram', 'facebook: Facebook'])
    expect(kinds({ website: 'https://www.instagram.com/igreja', instagram: '@igreja' })).toEqual(['instagram: Instagram'])
    expect(kinds({ website: 'https://igreja.org.br', youtube: '@igreja' })).toEqual(['website: Site', 'youtube: YouTube'])
  })
})

describe('perguntas de cada página', () => {
  const pt = createDirectory(brazil, 'pt')
  const en = createDirectory(brazil, 'en')

  it('a cidade diz onde está e quantas igrejas tem', () => {
    const about = aboutPlace({ region: 'PE', city: 'Recife' }, pt, 'pt')
    expect(about.lead).toContain('Recife')
    expect(about.questions.length).toBeGreaterThan(1)
    for (const question of about.questions) expect(question.join(' ')).not.toMatch(/undefined|null|\bNaN\b/)
  })

  it('a jurisdição responde nas duas línguas, com as mesmas perguntas', () => {
    const page = { regionCounts: undefined }
    const [a, b] = [aboutOrganization(pt.organizations.get('iab')!, page, pt, 'pt'), aboutOrganization(en.organizations.get('iab')!, page, en, 'en')]
    expect(a.questions.length).toBe(b.questions.length)
    expect(a.questions[0]![0]).toContain('Igreja Anglicana no Brasil (IAB)')
    expect(b.questions[0]![0]).toContain('Anglican Church in Brazil (IAB)')
  })
})

describe('resumo do início', () => {
  it('traz o trecho das jurisdições, que vira link para elas', () => {
    for (const lang of ['pt', 'en'] as const) {
      for (const payload of [brazil, { ...brazil, churches: [church()] }]) {
        const { text, organizations } = homeSummary(createDirectory(payload, lang), lang)
        expect(text.split(organizations)).toHaveLength(2)
      }
    }
    expect(homeSummary(createDirectory(brazil, 'pt'), 'pt').organizations).toMatch(/^\d+ jurisdições$/)
  })

  it('uma jurisdição e uma igreja independente: a frase não dá todas à jurisdição', () => {
    const independente = { ...brazil.organizations[0]!, slug: 'independente', independent: true }
    const payload = {
      ...brazil,
      organizations: [independente, ...brazil.organizations],
      churches: [church({ id: 'c0', slug: 'sao-joao', organization: 'independente' }), church()],
    }
    expect(homeSummary(createDirectory(payload, 'pt'), 'pt').text).toMatch(/^2 igrejas .+, da .+ e independentes\.$/)
    expect(homeSummary(createDirectory(payload, 'en'), 'en').text).toMatch(/^2 churches .+, of the .+ and independents\.$/)
  })
})

describe('diocese com igrejas em mais de um país', () => {
  it('conta só as deste país, e diz isso', () => {
    const lead = (countries?: string[]) => {
      const diocese = { slug: 'golfo', organization: 'iab', names: { pt: 'Chipre e Golfo', en: 'Cyprus and the Gulf' }, countries }
      const directory = createDirectory({ ...brazil, dioceses: [diocese], churches: [church({ diocese: 'golfo' })] }, 'pt')
      return aboutDiocese(directory.dioceseItems[0]!, directory, 'pt').lead
    }
    expect(lead()).toContain('tem 1 igreja neste diretório')
    expect(lead(['CY', 'BR'])).not.toContain('neste diretório')
    expect(lead(['CY', 'BR'])).toMatch(/tem 1 igreja .*Brasil/)
  })
})
