import { WORSHIP_SCALE, type Answers, type Degrees, type Feature, type Lang, type Topic } from './types'
import { LANGUAGE } from './languages'
import { answersOf, type Directory, type Item } from './directory'
import { distanceKm } from './geo'
import type { Place } from './search'
import { hourOf, worshipServices } from './schedule'
import { writtenLanguage } from './translate'
import type { Question, Text } from './text'

/** Pontos em que uma igreja pode combinar com a pessoa. */
export const CRITERIA = ['tradition', 'worship', 'emphasis', 'ordination', 'marriage'] as const satisfies readonly Topic[]
export type Criterion = (typeof CRITERIA)[number]

export interface QuizState {
  /** Pergunta em que a pessoa está. */
  step: number
  place?: Place | null
  /** País em que o lugar foi escolhido. */
  country?: string
  /** `null` = pulou; ausente = ainda não respondeu. */
  answers: Record<string, string | string[] | null>
  decisive: Partial<Record<string, boolean>>
  done: boolean
  /** Já respondida no cartão do início: não aparece de novo. */
  prefilled?: string
}

export const newQuiz = (): QuizState => ({ step: 0, answers: {}, decisive: {}, done: false })

/** Onde só há dioceses, não perguntamos o horário. */
export const questionsFor = (directory: Pick<Directory, 'country' | 'lang'>, t: Text): Question[] =>
  t.quiz.questions
    .filter((question) => question.id !== 'when' || directory.country.coverage === 3)
    .map((question) => (question.id === 'needs' ? withLanguage(question, directory, t) : question))

/** Países de outra língua, em que o culto em inglês é o que mais se procura. */
const OTHER_LANGUAGE_COUNTRIES = new Set(
  'AO AW BD BH BI CD CI CY DZ EG ET HK HT ID IL IN IQ JO JP KH KR LA LB LK MG MM MO MZ OM PK PS QA RW SD SN SY TH TN TO TW TZ VN WS'.split(' '),
)

/** Onde o culto em inglês é o comum, a língua do lugar que mais se ouve nas igrejas. */
const SECOND_LANGUAGES: Record<string, string> = {
  AE: 'ml',
  KW: 'ml',
  MY: 'cmn',
  SG: 'cmn',
  PH: 'tl',
  KE: 'sw',
  UG: 'lg',
  NG: 'yo',
  GH: 'ak',
  MW: 'ny',
  ZW: 'sn',
  ZM: 'bem',
  BW: 'tn',
  LS: 'st',
  SZ: 'ss',
  NA: 'ng',
  SS: 'ar',
  SL: 'kri',
  MU: 'fr',
  FJ: 'fj',
  VU: 'bi',
  SB: 'pis',
  PG: 'tpi',
}

/** O outro idioma que mais se procura em cada país: inglês onde se fala português ou espanhol; nos demais, o de quem lê o site, ou espanhol. */
export function otherLanguage({ country, lang }: Pick<Directory, 'country' | 'lang'>): string {
  const second = SECOND_LANGUAGES[country.code]
  if (second) return second
  if (OTHER_LANGUAGE_COUNTRIES.has(country.code) || writtenLanguage(country.code) !== 'en') return 'en'
  return lang === 'pt' ? 'pt' : 'es'
}

/** Línguas de igrejas da Austrália, da Ásia, da África e do Pacífico que o navegador não sabe dizer, ou só diz "chinês". */
const LANGUAGE_NAMES: Record<string, Record<Lang, string>> = {
  aii: { pt: 'assírio', en: 'Assyrian', es: 'asirio' },
  apd: { pt: 'árabe sudanês', en: 'Sudanese Arabic', es: 'árabe sudanés' },
  bfa: { pt: 'bari', en: 'Bari', es: 'bari' },
  cmn: { pt: 'mandarim', en: 'Mandarin', es: 'mandarín' },
  bem: { pt: 'bemba', en: 'Bemba', es: 'bemba' },
  cr: { pt: 'cree', en: 'Cree', es: 'cree' },
  din: { pt: 'dinca', en: 'Dinka', es: 'dinka' },
  esl: { pt: 'língua de sinais egípcia', en: 'Egyptian Sign Language', es: 'lengua de signos egipcia' },
  iba: { pt: 'iban', en: 'Iban', es: 'iban' },
  ilo: { pt: 'ilocano', en: 'Ilocano', es: 'ilocano' },
  kar: { pt: 'karen', en: 'Karen', es: 'karen' },
  ki: { pt: 'quicuio', en: 'Kikuyu', es: 'kikuyu' },
  kri: { pt: 'krio', en: 'Krio', es: 'krio' },
  laj: { pt: 'lango', en: 'Lango', es: 'lango' },
  lg: { pt: 'luganda', en: 'Luganda', es: 'luganda' },
  nan: { pt: 'taiwanês', en: 'Taiwanese', es: 'taiwanés' },
  ng: { pt: 'oshindonga', en: 'Oshindonga', es: 'oshindonga' },
  pis: { pt: 'pijin', en: 'Pijin', es: 'pijin' },
}

export function languageName(code: string, lang: Lang): string {
  if (LANGUAGE_NAMES[code]) return LANGUAGE_NAMES[code][lang]
  return new Intl.DisplayNames([LANGUAGE[lang].tag], { type: 'language' }).of(code) ?? code
}

const withLanguage = (question: Question, directory: Pick<Directory, 'country' | 'lang'>, t: Text): Question => ({
  ...question,
  options: question.options?.map((option) =>
    option.value === 'language' ? { ...option, label: t.quiz.serviceIn(languageName(otherLanguage(directory), directory.lang)) } : option,
  ),
})

/**
 * Respostas guardadas numa versão anterior do quiz: o que não existe mais volta a ficar em
 * aberto. Um lugar de outro país também não serve aqui.
 */
export function restoreQuiz(kept: Partial<QuizState>, t: Text, country?: string): QuizState {
  const answers: QuizState['answers'] = {}
  for (const { id, options } of t.quiz.questions) {
    const answer = kept.answers?.[id]
    if (answer === undefined || !options) continue
    const valid = (value: string) => options.some((option) => option.value === value)
    if (Array.isArray(answer)) {
      if (answer.some(valid)) answers[id] = answer.filter(valid)
    } else if (answer === null || valid(answer)) answers[id] = answer
  }
  const lost = Object.keys(kept.answers ?? {}).some((id) => !(id in answers))
  const away = Boolean(kept.place && kept.country && country && kept.country !== country)
  return {
    ...newQuiz(),
    ...kept,
    answers,
    ...((lost || away) && { step: 0, done: false }),
    ...(lost && { prefilled: undefined }),
    ...(away && { place: undefined, country: undefined }),
  }
}

export const answered = (state: QuizState, id: string) => (id === 'place' ? state.place !== undefined : state.answers[id] !== undefined)
export const answerOf = (state: QuizState, id: string) => (id === 'place' ? state.place : state.answers[id])
/** O lugar sozinho não conta: ele também vem da busca. */
export const started = (state: QuizState) => state.step > 0 || Object.keys(state.answers).length > 0

/** 2 combina, 1 em parte, 0 difere, `null` sem posição pública. */
export type Mark = 0 | 1 | 2 | null

const mark = (distance: number): Mark => (distance === 0 ? 2 : distance === 1 ? 1 : 0)

/** De quem ordena só homens a quem ordena mulheres em tudo: a distância entre dois pontos diz quanto diferem. */
const ORDINATION_SCALE = ['men', 'deacons', 'priests', 'all']

export function markFor(criterion: Criterion, answers: Answers, wanted: string | string[]): Mark {
  if (criterion === 'tradition' || criterion === 'worship' || criterion === 'emphasis') {
    const degrees = answers[criterion]?.value as Degrees<string> | undefined
    if (!degrees) return null
    const scale: readonly string[] = criterion === 'worship' ? WORSHIP_SCALE : []
    const near = (value: string) => scale.length > 0 && degrees[0].some((main) => Math.abs(scale.indexOf(main) - scale.indexOf(value)) === 1)
    const wants = Array.isArray(wanted) ? wanted : [wanted]
    return Math.max(...wants.map((value) => (degrees[0].includes(value) ? 2 : degrees[1].includes(value) || near(value) ? 1 : 0))) as Mark
  }
  if (criterion === 'marriage') {
    const value = answers.marriage?.value
    if (!value) return null
    return value === wanted ? 2 : ['blessings', 'varies', 'discerning', 'two-teachings'].includes(value) ? 1 : 0
  }
  const value = answers.ordination?.value
  if (!value) return null
  return value === 'varies' ? 1 : mark(Math.abs(ORDINATION_SCALE.indexOf(value) - ORDINATION_SCALE.indexOf(wanted as string)))
}

const WEIGHTS: Record<Criterion, number> = { tradition: 3, worship: 2, emphasis: 1.5, ordination: 1.5, marriage: 1.5 }
/** Sem posição pública não é o mesmo que diferir: vale um pouco menos que "em parte". */
const UNKNOWN = 0.4
/** O que vale para a jurisdição pode não valer para a igreja: quanto mais geral, mais perto de "não sabemos". */
const CONFIDENCE = { church: 1, diocese: 0.9, organization: 0.75 }

export interface Evaluation {
  marks: Partial<Record<Criterion | 'needs' | 'when', Mark>>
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
    const found = markFor(criterion, answers, wanted)
    marks[criterion] = found
    const value = WEIGHTS[criterion] * (state.decisive[criterion] ? 2.5 : 1)
    weight += value
    sum += value * (found === null ? UNKNOWN : UNKNOWN + (found / 2 - UNKNOWN) * CONFIDENCE[answers[criterion]?.level ?? 'church'])
    if (state.decisive[criterion] && found === 0) vetoed = true
  }
  return { marks, score: weight ? sum / weight : 0.5, weight, vetoed }
}

/** 2 quando há culto num dos horários escolhidos, 0 quando não há, `null` quando não sabemos. */
function timeMark(item: Item, wanted: string[]): Mark {
  const services = worshipServices(item)
  if (!services.length) return null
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
  return fits ? 2 : 0
}

export interface Need {
  id: string
  /** `null` = a igreja não diz. */
  has: boolean | null
}

function needsOf(item: Item, wanted: string[], language: string): Need[] {
  const church = item.church
  return wanted.map((id) => {
    if (id !== 'language') return { id, has: church?.features?.[id as Feature] ?? null }
    if (church?.languages?.includes(language) || item.services.some((service) => service.language === language)) return { id, has: true }
    return { id, has: church?.languages?.length ? false : null }
  })
}

const needsMark = (needs: Need[]): Mark =>
  needs.every(({ has }) => has === null)
    ? null
    : needs.every(({ has }) => has)
      ? 2
      : needs.some(({ has }) => has)
        ? 1
        : needs.some(({ has }) => has === null)
          ? null
          : 0

const chosen = (answer: QuizState['answers'][string]) => (Array.isArray(answer) && answer.length ? answer : null)

export interface Suggestion {
  item: Item
  distance: number | null
  evaluation: Evaluation
  /** O que a pessoa precisa que a igreja tenha, e o que sabemos. */
  needs: Need[]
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
  const wantedNeeds = chosen(state.answers.needs)
  const wantedTimes = chosen(state.answers.when)
  const language = otherLanguage(directory)

  const candidates = directory.items
    .filter((item) => !item.closed)
    .map((item) => {
      const distance = place && !item.anywhere ? distanceKm(item, place) : null
      const evaluation = evaluate(answersOf(item, directory), state)
      const needs = item.kind === 'church' && wantedNeeds ? needsOf(item, wantedNeeds, language) : []
      if (needs.length) evaluation.marks.needs = needsMark(needs)
      if (item.kind === 'church' && wantedTimes) evaluation.marks.when = timeMark(item, wantedTimes)
      const serves = Boolean(place?.region && item.regions.includes(place.region))
      // Longe pesa contra em escala logarítmica: 5 km a mais importam perto, não a 300 km.
      const scale = distance == null ? 0 : item.kind === 'diocese' ? (serves ? distance / 160 : distance / 40) : distance / 12
      const penalty = place && item.anywhere ? 0.3 : distance == null ? 0 : Math.min(1.6, Math.log2(1 + scale) * 0.17)
      // Ter o que a pessoa precisa ajuda; não saber não tira pontos.
      const practical =
        needs.reduce((sum, { has }) => sum + (has === null ? 0 : has ? 0.15 : -0.2), 0) / (needs.length || 1) +
        (evaluation.marks.when == null ? 0 : evaluation.marks.when ? 0.07 : -0.07)
      const value = evaluation.score - penalty + practical + (item.services.length ? 0.03 : 0)
      return {
        item,
        distance,
        evaluation,
        needs,
        near: (item.anywhere && item.kind === 'diocese') || (serves && (item.kind === 'diocese' || item.anywhere)) || (distance ?? Infinity) <= reach,
        value,
      }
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
export function spokesOf(
  directory: Pick<Directory, 'country' | 'lang'>,
  state: QuizState,
  t: Text,
  countryName: string,
  placeName: (place: Place) => string,
): Spoke[] {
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
