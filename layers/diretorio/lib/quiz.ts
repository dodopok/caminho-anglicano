import type { Answers, Degrees, Topic } from './types'
import { answersOf, type Directory, type Item } from './directory'
import { distanceKm } from './geo'
import type { Place } from './search'
import { hourOf, worshipServices } from './schedule'
import type { Question, Text } from './text'

/** Pontos em que uma igreja pode combinar com a pessoa. */
export const CRITERIA = ['tradition', 'worship', 'emphasis', 'ordination', 'marriage'] as const satisfies readonly Topic[]
export type Criterion = (typeof CRITERIA)[number]

export interface QuizState {
  /** Pergunta em que a pessoa está. */
  step: number
  place?: Place | null
  /** `null` = pulou; ausente = ainda não respondeu. */
  answers: Record<string, string | string[] | null>
  decisive: Partial<Record<string, boolean>>
  done: boolean
  /** Já respondida no cartão do início: não aparece de novo. */
  prefilled?: string
}

export const newQuiz = (): QuizState => ({ step: 0, answers: {}, decisive: {}, done: false })

/** Onde só há dioceses, não perguntamos o horário. */
export const questionsFor = (directory: Pick<Directory, 'country'>, t: Text): Question[] =>
  directory.country.coverage === 3 ? t.quiz.questions : t.quiz.questions.filter((question) => question.id !== 'when')

export const answered = (state: QuizState, id: string) => (id === 'place' ? state.place !== undefined : state.answers[id] !== undefined)
export const answerOf = (state: QuizState, id: string) => (id === 'place' ? state.place : state.answers[id])
export const started = (state: QuizState) => state.step > 0 || state.place !== undefined || Object.keys(state.answers).length > 0

/** 2 combina, 1 em parte, 0 difere, `null` sem posição pública. */
export type Mark = 0 | 1 | 2 | null

export function markFor(criterion: Criterion, answers: Answers, wanted: string | string[]): Mark {
  if (criterion === 'tradition' || criterion === 'worship' || criterion === 'emphasis') {
    const degrees = answers[criterion]?.value as Degrees<string> | undefined
    if (!degrees) return null
    const wants = Array.isArray(wanted) ? wanted : [wanted]
    return Math.max(...wants.map((value) => (degrees[0].includes(value) ? 2 : degrees[1].includes(value) ? 1 : 0))) as Mark
  }
  if (criterion === 'marriage') {
    const value = answers.marriage?.value
    if (!value) return null
    return value === wanted ? 2 : ['blessings', 'varies', 'discerning', 'two-teachings'].includes(value) ? 1 : 0
  }
  const value = answers.ordination?.value
  if (!value) return null
  if (value === wanted) return 2
  if (value === 'varies') return 1
  if (wanted === 'men') return value === 'deacons' ? 1 : 0
  return value === 'men' || value === 'deacons' ? 0 : 1
}

const WEIGHTS: Record<Criterion, number> = { tradition: 3, worship: 2, emphasis: 1.5, ordination: 1.5, marriage: 1.5 }

export interface Evaluation {
  marks: Partial<Record<Criterion, Mark>>
  score: number
  /** Soma dos pesos; 0 quando a pessoa não marcou nenhuma preferência. */
  weight: number
  /** Difere num ponto que a pessoa marcou como decisivo. */
  vetoed: boolean
}

export function evaluate(answers: Answers, state: QuizState): Evaluation {
  const marks: Evaluation['marks'] = {}
  let sum = 0
  let weight = 0
  let vetoed = false
  for (const criterion of CRITERIA) {
    const wanted = state.answers[criterion]
    if (wanted == null) continue
    const mark = markFor(criterion, answers, wanted)
    marks[criterion] = mark
    const value = WEIGHTS[criterion] * (state.decisive[criterion] ? 2.5 : 1)
    weight += value
    // Sem posição pública não é o mesmo que diferir: vale um pouco menos que "em parte".
    sum += value * (mark === null ? 0.4 : mark / 2)
    if (state.decisive[criterion] && mark === 0) vetoed = true
  }
  return { marks, score: weight ? sum / weight : 0.5, weight, vetoed }
}

/** 1 quando há culto num dos horários escolhidos, -1 quando não há, 0 quando não sabemos. */
function fitsTime(item: Item, state: QuizState): number {
  const wanted = state.answers.when
  const services = worshipServices(item)
  if (!Array.isArray(wanted) || !wanted.length || !services.length) return 0
  const fits = services.some(({ day, time }) =>
    wanted.some((slot) =>
      slot === 'sunday-morning'
        ? day === 0 && hourOf(time) < 12
        : slot === 'sunday-later'
          ? day === 0 && hourOf(time) >= 12
          : slot === 'saturday'
            ? day === 6
            : day > 0 && day < 6,
    ),
  )
  return fits ? 1 : -1
}

export interface Suggestion {
  item: Item
  distance: number | null
  evaluation: Evaluation
}

export interface OrganizationResult extends Evaluation {
  slug: string
  /** Não achamos posição pública em nenhum dos pontos marcados. */
  unknown: boolean
}

export interface QuizResult {
  suggestions: Suggestion[]
  /** Todas as próximas diferem num ponto decisivo; mostramos mesmo assim. */
  allVetoed: boolean
  /** Não há nada perto do lugar escolhido. */
  far: boolean
  organizations: OrganizationResult[]
}

export function recommend(directory: Directory, state: QuizState): QuizResult {
  const place = state.place ?? null
  const byOrganization = new Map([...directory.organizations.values()].map((organization) => [organization.slug, evaluate(organization.answers, state)]))
  const reach = directory.byDiocese ? 500 : 100

  const candidates = directory.items
    .filter((item) => !item.closed)
    .map((item) => {
      const distance = place && !item.anywhere ? distanceKm(item, place) : null
      const evaluation = item.kind === 'diocese' ? evaluate(answersOf(item, directory), state) : byOrganization.get(item.organization)!
      const serves = Boolean(place?.region && item.regions.includes(place.region))
      // Longe pesa contra em escala logarítmica: 5 km a mais importam perto, não a 300 km.
      const scale = distance == null ? 0 : item.kind === 'diocese' ? (serves ? distance / 160 : distance / 40) : distance / 12
      const penalty = place && item.anywhere ? 0.3 : distance == null ? 0 : Math.min(1.6, Math.log2(1 + scale) * 0.17)
      const value = evaluation.score - penalty + fitsTime(item, state) * 0.07 + (item.services.length ? 0.03 : 0)
      return { item, distance, evaluation, near: item.anywhere || (serves && item.kind === 'diocese') || (distance ?? 0) <= reach, value }
    })

  const allowed = candidates.filter((candidate) => !candidate.evaluation.vetoed).sort((a, b) => b.value - a.value)
  let pool = place ? allowed.filter((candidate) => candidate.near) : allowed
  let allVetoed = false
  if (place && !pool.length) {
    const vetoedNear = candidates.filter((candidate) => candidate.evaluation.vetoed && candidate.near && !candidate.item.anywhere)
    if (vetoedNear.length) {
      pool = vetoedNear.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
      allVetoed = true
    }
  }

  const suggestions: Suggestion[] = []
  for (const candidate of pool) {
    if (suggestions.length === 3) break
    // Variedade: não repete a jurisdição logo na segunda indicação.
    const same = suggestions.filter((other) => other.item.organization === candidate.item.organization).length
    const limit = directory.byDiocese ? 3 : suggestions.length ? 2 : 1
    if (same < limit) suggestions.push(candidate)
  }
  if (!suggestions.length && allowed.length) suggestions.push([...allowed].sort((a, b) => (a.distance ?? 1e6) - (b.distance ?? 1e6))[0]!)

  const organizations = [...directory.organizations.values()]
    .filter((organization) => !organization.independent)
    .map((organization) => {
      const evaluation = byOrganization.get(organization.slug)!
      return { slug: organization.slug, ...evaluation, unknown: evaluation.weight > 0 && Object.values(evaluation.marks).every((mark) => mark === null) }
    })
    .sort((a, b) => Number(a.vetoed) - Number(b.vetoed) || Number(a.unknown) - Number(b.unknown) || b.score - a.score)

  return { suggestions, allVetoed, far: Boolean(place) && !pool.length, organizations }
}

/* ---------- a bússola do quiz ---------- */

export interface Spoke {
  id: string
  label: string
  /** A resposta em palavras, ou "Pulou". */
  answer: string
  state: 'open' | 'skipped' | 'answered'
}

export function answerLabel(question: Question, state: QuizState, t: Text, placeName: (place: Place) => string): string {
  if (question.id === 'place') return state.place ? placeName(state.place) : t.result.skipped
  const answer = state.answers[question.id]
  if (answer == null) return t.result.skipped
  return (Array.isArray(answer) ? answer : [answer]).map((value) => question.options?.find((option) => option.value === value)?.label ?? value).join(', ')
}

/** As oito pontas: um assunto cada. Onde são sete perguntas, a primeira ponta é o país. */
export function spokesOf(directory: Pick<Directory, 'country'>, state: QuizState, t: Text, countryName: string, placeName: (place: Place) => string): Spoke[] {
  const spokes = questionsFor(directory, t).map((question): Spoke => ({
    id: question.id,
    label: question.label,
    answer: answerLabel(question, state, t, placeName),
    state: !answered(state, question.id) ? 'open' : answerOf(state, question.id) == null ? 'skipped' : 'answered',
  }))
  return spokes.length === 8 ? spokes : [{ id: 'country', label: t.add.country, answer: countryName, state: 'answered' }, ...spokes]
}

/** Em quantos pontos combina, do total que a pessoa marcou. */
export const fitCount = ({ marks }: Pick<Evaluation, 'marks'>): [number, number] => [
  Object.values(marks).filter((mark) => mark === 2).length,
  Object.keys(marks).length,
]
