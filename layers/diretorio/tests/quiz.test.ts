import { describe, expect, it } from 'vitest'
import { evaluate, markFor, newQuiz, recommend } from '../lib/quiz'
import { cities, directory } from './fixtures'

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
})
