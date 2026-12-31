import { describe, expect, it } from 'vitest'
import { answersAround, answersOf, createDirectory } from '../lib/directory'
import { evaluate, markFor, newQuiz, questionsFor, recommend, restoreQuiz } from '../lib/quiz'
import { emptyFilters, search } from '../lib/search'
import { textFor } from '../lib/text'
import type { Answers, Church } from '../lib/types'
import { brazil, church, cities, directory, unitedStates } from './fixtures'

const recife = cities[0]!
const iab = directory.organizations.get('iab')!.answers

describe('quiz', () => {
  it('distingue combinar, combinar em parte, diferir e não saber', () => {
    expect(markFor('tradition', iab, 'evangelical')).toBe(2)
    expect(markFor('tradition', iab, 'charismatic')).toBe(1)
    expect(markFor('tradition', iab, 'reformed')).toBe(0)
    expect(markFor('worship', iab, 'solemn')).toBeNull()
  })

  it('não conta como diferença a falta de posição pública', () => {
    const state = { ...newQuiz(), answers: { worship: 'solemn' }, decisive: { worship: true } }
    expect(evaluate(iab, state).vetoed).toBe(false)
  })

  it('tira das indicações quem difere num ponto decisivo', () => {
    const { suggestions, allVetoed } = recommend(directory, { ...newQuiz(), place: recife, answers: { marriage: 'man-woman' }, decisive: { marriage: true } })
    expect(allVetoed).toBe(false)
    expect(suggestions.map(({ item }) => item.organization)).toEqual(['iab'])
  })

  it('quando todas perto diferem, mostra mesmo assim e avisa', () => {
    const { suggestions, allVetoed } = recommend(directory, { ...newQuiz(), place: recife, answers: { tradition: 'reformed' }, decisive: { tradition: true } })
    expect(allVetoed).toBe(true)
    expect(suggestions.length).toBeGreaterThan(0)
  })

  it('avisa quando não há nada perto', () => {
    const { far, suggestions } = recommend(directory, { ...newQuiz(), place: { name: 'Manaus', region: 'AM', lat: -3.1, lng: -60 } })
    expect(far).toBe(true)
    expect(suggestions).toHaveLength(1)
  })

  it('funciona com todas as perguntas puladas', () => {
    const { suggestions } = recommend(directory, { ...newQuiz(), place: null, answers: { tradition: null, marriage: null } })
    expect(suggestions.length).toBeGreaterThan(0)
  })

  it('no culto, o vizinho na escala combina em parte', () => {
    const traditional: Answers = { worship: { value: [['traditional'], []], status: 'published' } }
    expect(markFor('worship', traditional, 'traditional')).toBe(2)
    expect(markFor('worship', traditional, 'solemn')).toBe(1)
    expect(markFor('worship', traditional, 'blended')).toBe(1)
    expect(markFor('worship', traditional, 'informal')).toBe(0)
  })

  it('na ordenação, a nota cai com a distância entre as posições', () => {
    const only = (value: 'men' | 'deacons' | 'priests' | 'all' | 'varies'): Answers => ({ ordination: { value, status: 'published' } })
    expect(markFor('ordination', only('men'), 'men')).toBe(2)
    expect(markFor('ordination', only('deacons'), 'men')).toBe(1)
    expect(markFor('ordination', only('all'), 'priests')).toBe(1)
    expect(markFor('ordination', only('deacons'), 'all')).toBe(0)
    expect(markFor('ordination', only('varies'), 'men')).toBe(1)
  })
})

describe('quiz, igreja por igreja', () => {
  const near = { lat: -8.06, lng: -34.89, organization: 'ieab', services: [{ day: 0, time: '10:00' }] }
  const withChurches = (...churches: Array<Partial<Church>>) =>
    createDirectory(
      {
        ...brazil,
        dioceses: [
          {
            slug: 'ieab-dar',
            organization: 'ieab',
            names: { pt: 'Recife', en: 'Recife' },
            answers: { marriage: { value: 'discerning', status: 'published' } },
          },
        ],
        churches: churches.map((over, index) => church({ ...near, id: `x${index}`, slug: `igreja-${index}`, name: `Igreja ${index}`, ...over })),
      },
      'pt',
    )
  const solemn: Answers = { worship: { value: [['solemn'], []], status: 'published' } }

  it('vale a resposta da igreja, depois a da diocese, depois a da jurisdição', () => {
    const local = withChurches({ answers: solemn, diocese: 'ieab-dar' })
    const answers = answersOf(local.items[0]!, local)
    expect(answers.worship).toMatchObject({ level: 'church' })
    expect(answers.marriage).toMatchObject({ value: 'discerning', level: 'diocese' })
    expect(answers.ordination).toMatchObject({ value: 'all', level: 'organization' })
  })

  it('duas igrejas da mesma jurisdição podem ter notas diferentes', () => {
    const local = withChurches({}, { answers: solemn })
    const { suggestions } = recommend(local, { ...newQuiz(), place: recife, answers: { worship: 'solemn' } })
    expect(suggestions[0]!.item.slug).toBe('igreja-1')
    expect(suggestions[0]!.evaluation.score).toBeGreaterThan(suggestions[1]!.evaluation.score)
  })

  it('a posição da jurisdição pesa menos do que a da própria igreja', () => {
    const own = withChurches({ answers: { ordination: { value: 'all', status: 'published' } } })
    const inherited = withChurches({})
    const state = { ...newQuiz(), answers: { ordination: 'all' } }
    const score = (local: typeof own) => recommend(local, state).suggestions[0]!.evaluation.score
    expect(score(own)).toBeGreaterThan(score(inherited))
  })

  it('ter o que a pessoa precisa ajuda, e não saber não tira pontos', () => {
    const state = { ...newQuiz(), place: recife, answers: { needs: ['children', 'language'] } }
    const local = withChurches({ features: { children: false } }, {}, { features: { children: true }, languages: ['pt', 'en'] })
    const { suggestions } = recommend(local, state)
    expect(suggestions.map(({ item }) => item.slug)).toEqual(['igreja-2', 'igreja-1'])
    expect(suggestions[0]!.needs).toEqual([
      { id: 'children', has: true },
      { id: 'language', has: true },
    ])
    expect(suggestions[0]!.evaluation.marks.needs).toBe(2)
    expect(suggestions[1]!.evaluation.marks.needs).toBeNull()
  })
})

describe('perguntas do quiz', () => {
  it('são oito onde há igrejas e sete onde só há dioceses', () => {
    expect(questionsFor(directory, textFor('pt'))).toHaveLength(8)
    expect(questionsFor(createDirectory(unitedStates, 'en'), textFor('en')).map(({ id }) => id)).not.toContain('when')
  })

  it('o outro idioma muda com o país e com o idioma do site', () => {
    const label = (local: typeof directory, lang: 'pt' | 'en') =>
      questionsFor(local, textFor(lang))
        .find(({ id }) => id === 'needs')!
        .options!.find(({ value }) => value === 'language')!.label
    expect(label(directory, 'pt')).toBe('Culto em inglês')
    expect(label(createDirectory(unitedStates, 'en'), 'en')).toBe('A service in Spanish')
    expect(label(createDirectory(unitedStates, 'pt'), 'pt')).toBe('Culto em português')
  })

  it('casamento entre homem e mulher é a primeira opção', () => {
    for (const lang of ['pt', 'en'] as const) {
      expect(
        textFor(lang)
          .quiz.questions.find(({ id }) => id === 'marriage')!
          .options!.map(({ value }) => value),
      ).toEqual(['man-woman', 'inclusive'])
    }
  })

  it('na ordenação, homens e mulheres em todos os ministérios vem primeiro', () => {
    for (const lang of ['pt', 'en'] as const)
      expect(
        textFor(lang)
          .quiz.questions.find((question) => question.id === 'ordination')
          ?.options?.map((option) => option.value),
      ).toEqual(['all', 'priests', 'deacons', 'men'])
  })

  it('o lugar guardado de outro país não vale aqui, e as respostas ficam', () => {
    const t = textFor('pt')
    const place = { name: 'Diadema', region: 'SP', lat: -23.7, lng: -46.6 }
    const kept = { step: 3, done: true, answers: { ordination: 'all' }, place, country: 'BR' }
    expect(restoreQuiz(kept, t, 'BR')).toMatchObject({ place, done: true })
    expect(restoreQuiz(kept, t, 'US')).toMatchObject({ place: undefined, done: false, answers: { ordination: 'all' } })
  })

  it('respostas guardadas de uma versão anterior voltam a ficar em aberto', () => {
    const t = textFor('pt')
    const old = restoreQuiz({ step: 5, done: true, answers: { worship: 'liturgical', moment: 'new', marriage: 'man-woman', tradition: null } }, t)
    expect(old.answers).toEqual({ marriage: 'man-woman', tradition: null })
    expect(old).toMatchObject({ step: 0, done: false })
    const current = { ...newQuiz(), step: 8, done: true, answers: { worship: 'solemn', needs: ['children'] } }
    expect(restoreQuiz(current, t)).toMatchObject(current)
  })
})

describe('de quem é a posição que aparece na igreja', () => {
  const abroad = (diocese: Answers, own?: Church['answers']) => {
    const directory = createDirectory(
      {
        ...unitedStates,
        country: { ...unitedStates.country, coverage: 3 },
        organizations: [
          {
            ...unitedStates.organizations[0]!,
            answers: {
              tradition: {
                value: [['evangelical'], ['reformed']],
                status: 'proposed',
              },
              ordination: { value: 'varies', status: 'proposed' },
              marriage: { value: 'man-woman', status: 'proposed' },
            },
          },
        ],
        dioceses: [{ ...unitedStates.dioceses[0]!, answers: diocese }],
        churches: [
          church({
            organization: 'tec',
            diocese: 'tec-new-york',
            region: 'NY',
            answers: own,
          }),
        ],
      },
      'en',
    )
    return {
      directory,
      item: directory.items.find((item) => item.kind === 'church')!,
    }
  }

  it('fora do Brasil, a tradição da jurisdição não desce para a igreja nem para o filtro', () => {
    const { directory, item } = abroad({})
    expect(answersOf(item, directory).tradition).toBeUndefined()
    expect(answersOf(item, directory).marriage).toMatchObject({
      value: 'man-woman',
      level: 'organization',
    })
    expect(search(emptyFilters({ traditions: ['reformed'] }), directory)).toHaveLength(0)
  })

  it('a da diocese e a da própria igreja continuam valendo', () => {
    const local: Answers = {
      tradition: { value: [['anglo-catholic'], []], status: 'proposed' },
    }
    const inherited = abroad(local)
    expect(answersOf(inherited.item, inherited.directory).tradition).toMatchObject({ level: 'diocese' })
    const own = abroad(local, {
      tradition: { value: [['charismatic'], []], status: 'proposed' },
    })
    expect(answersOf(own.item, own.directory).tradition).toMatchObject({
      value: [['charismatic'], []],
      level: 'church',
    })
    expect(answersAround(own.item, own.directory).tradition).toMatchObject({
      value: [['anglo-catholic'], []],
      level: 'diocese',
    })
  })

  it('no quadro da jurisdição, vale a ordenação da diocese, e "varia" quando não a sabemos', () => {
    const known = abroad({
      ordination: { value: 'priests', status: 'proposed' },
    })
    expect(answersAround(known.item, known.directory).ordination).toMatchObject({ value: 'priests', level: 'diocese' })
    const unknown = abroad({ ordination: { value: null, status: 'proposed' } })
    expect(answersAround(unknown.item, unknown.directory).ordination).toMatchObject({ value: 'varies', level: 'organization' })
  })

  it('no Brasil, a tradição conferida da jurisdição segue valendo', () => {
    expect(answersOf(directory.items[0]!, directory).tradition).toMatchObject({
      level: 'organization',
    })
  })
})
