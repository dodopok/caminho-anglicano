import { answersOf, cityLabel, organizationName, organizationShort, sortedOrganizations, type Directory, type Item } from './directory'
import { distanceKm } from './geo'
import { capitalize } from './normalize'
import { mainBooks } from './main-service'
import { bookFor, bookName } from './ordo'
import { languageName } from './quiz'
import { byDay, dayTimes, weeksNote, worshipServices } from './schedule'
import { churchLinks, churchPhones } from './seo'
import type { QuestionOption, Text } from './text'
import type { Answers, Lang, Organization, Service } from './types'
import { NEED_FEATURES } from './types'
import { clergyLine, serviceName } from './translate'

/** Campo da página em que a pessoa tocou em "Está errado?". */
export type ReportField = keyof Text['report']['fields']

export interface ReportTarget {
  field: ReportField
  item?: Item
  organization?: Organization
}

/** Na página toda, escolher um assunto leva aos motivos daquele assunto. */
const SUBJECTS: Partial<Record<ReportField, string[]>> = {
  church: ['schedule', 'address', 'contact', 'organization', 'profile'],
  profile: ['worship', 'emphasis', 'tradition', 'ordination', 'marriage', 'languages', 'features'],
  page: ['worship', 'emphasis', 'ordination', 'marriage'],
  quiz: ['worship', 'emphasis', 'tradition', 'ordination', 'marriage'],
}

export const subjectOf = (field: ReportField, reason: string): ReportField | null => (SUBJECTS[field]?.includes(reason) ? (reason as ReportField) : null)

/** Os motivos de cada campo. Vazio quando a pergunta já é direta: "como é o certo?". */
export function reasonsFor({ field, item }: ReportTarget, t: Text): Array<{ value: string; label: string }> {
  const { reasons, fields } = t.report
  if (field === 'quiz' || field === 'profile') return SUBJECTS[field]!.map((value) => ({ value, label: fields[value as ReportField] }))
  if (field === 'schedule' && item && !worshipServices(item).length) {
    return [
      { value: 'time-missing', label: t.report.iKnowTime },
      { value: 'closed', label: reasons.schedule.closed },
    ]
  }
  if (!(field in reasons)) return []
  return Object.entries(reasons[field as keyof typeof reasons]).map(([value, label]) => ({ value, label }))
}

/* ---------- o que a página mostra hoje ---------- */

const optionsOf = (id: string, t: Text) => t.quiz.questions.find((question) => question.id === id)?.options ?? []
const labelsOf = (values: string[] | undefined, id: string, t: Text) =>
  (values ?? []).map((value) => optionsOf(id, t).find((option) => option.value === value)?.label ?? value).join(', ')

export function traditionText(answers: Answers, t: Text): string {
  return (answers.tradition?.value?.flat() ?? []).map((value) => t.traditions[value]).join(', ')
}

/** O que a página mostra hoje naquele campo. */
export function currentText({ field, item, organization }: ReportTarget, directory: Directory, t: Text, lang: Lang): string {
  const answers = item ? answersOf(item, directory) : (organization?.answers ?? {})
  switch (field) {
    case 'schedule':
      return item
        ? byDay(item)
            .map((entry) => capitalize(dayTimes(entry, t)))
            .join('\n')
        : ''
    case 'address':
      return item ? [item.church?.address, cityLabel(item, directory, t.church.cityUnknown)].filter(Boolean).join('\n') : ''
    case 'contact':
      return item ? [...linksOf(item, t).map((link) => link.label), clergyLine(item.church?.clergy ?? [], lang)].filter(Boolean).join(', ') : ''
    case 'organization': {
      if (!item) return ''
      const diocese = item.diocese ?? directory.dioceses.get(item.church?.diocese ?? '')
      return [organizationName(directory.organizations.get(item.organization), lang), item.kind === 'church' && diocese?.names[lang]].filter(Boolean).join(', ')
    }
    case 'book': {
      const found = item && bookFor(directory, item.organization, item.church && mainBooks(item.church))
      return found && !found.fit ? bookName(found.book, lang) : ''
    }
    case 'worship':
      return labelsOf(answers.worship?.value?.[0], 'worship', t)
    case 'emphasis':
      return [traditionText(answers, t), labelsOf(answers.emphasis?.value?.[0], 'emphasis', t)].filter(Boolean).join('\n')
    case 'tradition':
      return traditionText(answers, t)
    case 'ordination':
      return t.ordinationSentences[answers.ordination?.value ?? 'unknown']
    case 'marriage':
      return t.marriageSentences[answers.marriage?.value ?? 'unknown']
    case 'languages':
      return (item?.church?.languages ?? []).map((code) => languageName(code, lang)).join(', ')
    case 'features':
      return featuresOf(item)
        .map((id) => t.church.features[id])
        .join(', ')
    default:
      return ''
  }
}

const featuresOf = (item?: Item) => NEED_FEATURES.filter((id) => item?.church?.features?.[id])

/** Site, redes e telefones que a página mostra, cada um com o endereço, para a pessoa dizer qual falhou. */
const linksOf = (item: Item, t: Text): QuestionOption[] => [
  ...churchLinks(item, t.common.website).map(({ kind, name }) => ({ value: kind as string, label: name })),
  ...churchPhones(item).map(({ kind }) => ({ value: kind as string, label: t.report.ask.contactKinds[kind] })),
]

/* ---------- o que perguntamos ---------- */

export interface ReportQuestion {
  id: string
  /** A equipe lê a pergunta junto da resposta. */
  label: string
  kind: 'rows' | 'chips' | 'select' | 'text' | 'long' | 'time' | 'link' | 'place'
  options?: QuestionOption[]
  /** Quantas dá para marcar; ausente = uma. */
  max?: number
  hint?: string
  placeholder?: string
  /** O que a página já mostra, para a pessoa só corrigir. */
  start?: string[]
  /** Deixar como está não corrige nada. */
  mustChange?: boolean
  optional?: boolean
  /** Entre as que têm a mesma marca, basta responder uma. */
  oneOf?: string
}

/** Respostas por pergunta. O que se escreve é uma lista de um só. */
export type ReportValues = Record<string, string[]>

export interface ReportDraft extends ReportTarget {
  /** Vazio nos campos que vão direto à pergunta. */
  reason: string
  values: ReportValues
}

/** Resposta em que a pessoa diz que nenhuma das opções serve, e escreve a dela. */
const OTHER = 'other'
/** Mais uma além das marcadas, que a pessoa escreve. */
const MORE = 'more'
/** Línguas a oferecer: as que a página mostra, as mais comuns no país e as que mais aparecem no mundo. */
const COMMON_LANGUAGES = ['en', 'es', 'pt', 'fr']
const LANGUAGE_CHOICES = 8
/** Mais opções que isto cansam em botões: vira uma lista para abrir. */
const MANY_OPTIONS = 8
const NEARBY_KM = 3

/** Aqui quem avisa pode saber do erro sem saber o certo; então conta o que viu. */
const MAY_NOT_KNOW = new Set(['time-changed', 'time-missing', 'moved', 'wrong-pin', 'incomplete', 'clergy-changed', 'switched', 'other-book', ''])
export const mayNotKnow = ({ reason }: Pick<ReportDraft, 'reason'>) => MAY_NOT_KNOW.has(reason)

const serviceKey = ({ day, time, label }: Service) => [day, time, label].filter((part) => part !== undefined).join(' ')

function serviceOptions(item: Item, t: Text, lang: Lang): QuestionOption[] {
  const seen = new Map<string, QuestionOption>()
  for (const service of worshipServices(item)) {
    const name = service.label ? `, ${serviceName(service.label, lang)}` : ''
    const weeks = weeksNote(service.weeks, service.day, t)
    seen.set(serviceKey(service), {
      value: serviceKey(service),
      label: `${capitalize(t.days.short[service.day]!)} ${t.common.clock(service.time)}${weeks && ` (${weeks})`}${name}`,
    })
  }
  return [...seen.values()]
}

function languageOptions(item: Item | undefined, directory: Directory, lang: Lang): QuestionOption[] {
  const current = item?.church?.languages ?? []
  const uses = new Map<string, number>()
  for (const entry of directory.items) for (const code of entry.church?.languages ?? []) uses.set(code, (uses.get(code) ?? 0) + 1)
  const local = [...uses].sort(([, a], [, b]) => b - a).map(([code]) => code)
  const codes = [...new Set([...current, ...local.slice(0, LANGUAGE_CHOICES - COMMON_LANGUAGES.length), ...COMMON_LANGUAGES, ...local])]
  return codes.slice(0, Math.max(LANGUAGE_CHOICES, current.length)).map((value) => ({ value, label: capitalize(languageName(value, lang)) }))
}

/** As perguntas que faltam para a equipe poder corrigir. Mudam conforme a pessoa responde. */
export function questionsFor(draft: ReportDraft, directory: Directory, t: Text, lang: Lang): ReportQuestion[] {
  const { field, item, organization, reason, values } = draft
  const { ask } = t.report
  const first = (id: string) => values[id]?.[0]
  const listed = (options: QuestionOption[]) => (options.length > MANY_OPTIONS ? 'select' : 'chips')
  const withOther = (options: QuestionOption[], label = ask.other) => [...options, { value: OTHER, label }]
  /** Uma escolha e, se nada servir, o campo para escrever. */
  const choice = (id: string, label: string, options: QuestionOption[], more: Partial<ReportQuestion> = {}, write = ask.otherWhich): ReportQuestion[] => [
    { id, label, kind: listed(options), options, ...more },
    ...(values[id]?.includes(OTHER) ? [{ id: `${id}-other`, label: write, kind: 'text' as const }] : []),
  ]
  const comment: ReportQuestion = { id: 'comment', label: ask.comment, kind: 'long', optional: true }
  const called: ReportQuestion = { id: 'label', label: ask.label, kind: 'text', placeholder: ask.labelPlaceholder, optional: true }
  const how: ReportQuestion[] = [
    {
      id: 'how',
      label: ask.how,
      kind: 'chips',
      options: Object.entries(ask.hows)
        .filter(([value]) => value !== 'visit' || item?.kind === 'church')
        .map(([value, label]) => ({ value, label })),
    },
    ...(first('how') === 'online' ? [{ id: 'link', label: ask.link, kind: 'link' as const, placeholder: ask.linkPlaceholder }] : []),
    ...(first('how') === OTHER ? [{ id: 'how-other', label: ask.howOther, kind: 'text' as const }] : []),
  ]

  const services = item ? serviceOptions(item, t, lang) : []
  const pickService = (id: string, label: string): ReportQuestion => ({
    id,
    label,
    kind: listed(services),
    options: services,
    ...(services.length === 1 && { start: [services[0]!.value] }),
  })
  if (mayNotKnow(draft) && values.unknown?.length)
    return [...(reason === 'time-changed' ? [pickService('service', ask.which)] : []), { id: 'clue', label: ask.clue, kind: 'long', hint: ask.clueHint }]

  /** As opções do quiz, com o campo livre no fim para quem não se vê em nenhuma. */
  const position = (id: string, label: string, options: QuestionOption[], more: Partial<ReportQuestion> = {}) =>
    choice(id, label, withOther(options, ask.noneFits), { kind: 'rows', ...more, ...(more.max && { hint: ask.upTo(more.max) }) }, ask.describe)
  const sentences = (all: Record<string, string>) =>
    Object.entries(all)
      .filter(([value]) => value !== 'unknown' && (value !== 'varies' || item?.kind !== 'church'))
      .map(([value, label]) => ({ value, label }))
  /** Uma jurisdição ou diocese junta mais ênfases que uma igreja. */
  const most = item?.kind === 'church' ? 2 : 4
  const positions: Record<string, () => ReportQuestion[]> = {
    worship: () => position('worship', t.topics.worship, optionsOf('worship', t)),
    emphasis: () => position('emphasis', t.topics.emphasis, optionsOf('emphasis', t), { max: most }),
    tradition: () => position('tradition', t.filters.tradition, optionsOf('tradition', t), { max: most }),
    ordination: () => position('ordination', t.topics.ordination, sentences(t.ordinationSentences)),
    marriage: () => position('marriage', t.topics.marriage, sentences(t.marriageSentences)),
  }

  const when = (start?: string): ReportQuestion[] => [
    {
      id: 'day',
      label: ask.day,
      kind: 'chips',
      options: t.days.short.map((label, day) => ({ value: String(day), label: capitalize(label) })),
      ...(start && { start: [start] }),
    },
    { id: 'time', label: ask.time, kind: 'time' },
    {
      id: 'every',
      label: ask.every,
      kind: 'chips',
      options: [
        { value: 'week', label: ask.everyWeek },
        { value: 'some', label: ask.someWeeks },
      ],
      start: ['week'],
    },
    ...(first('every') === 'some' ? [{ id: 'weeks', label: ask.weeks, kind: 'text' as const, placeholder: ask.weeksPlaceholder }] : []),
  ]
  switch (reason) {
    case 'closed':
      return [...how, comment]
    case 'time-changed': {
      const chosen = first('service') ?? (services.length === 1 ? services[0]!.value : undefined)
      return [pickService('service', ask.which), ...when(chosen?.split(' ')[0]), called, ...how, comment]
    }
    case 'time-missing':
      return [...when(), called, ...how, comment]
    case 'no-service':
      return [{ ...pickService('ended', ask.ended), max: services.length, hint: services.length > 1 ? ask.all : undefined }, ...how, comment]
    case 'moved':
      return [{ id: 'address', label: ask.address, kind: 'long', placeholder: ask.addressPlaceholder }, ...how, comment]
    case 'incomplete':
      return [
        {
          id: 'address',
          label: ask.address,
          kind: 'long',
          placeholder: ask.addressPlaceholder,
          start: [currentText({ field: 'address', item }, directory, t, lang).replace('\n', ', ')],
          mustChange: true,
        },
        comment,
      ]
    case 'wrong-pin':
      return [{ id: 'place', label: ask.place, kind: 'place', placeholder: ask.placePlaceholder }, comment]
    case 'broken-link': {
      const links = item ? linksOf(item, t) : []
      return [
        ...choice('broken', ask.brokenLink, withOther(links), links.length === 1 ? { start: [links[0]!.value] } : {}),
        { id: 'right', label: ask.rightLink, kind: 'link', optional: true },
        comment,
      ]
    }
    case 'clergy-changed':
      return [{ id: 'clergy', label: ask.clergy, kind: 'long', placeholder: ask.clergyPlaceholder }, ...how, comment]
    case 'contact-missing':
      return [
        ...choice('kind', ask.contactKind, withOther(Object.entries(ask.contactKinds).map(([value, label]) => ({ value, label })))),
        first('kind') === 'clergy'
          ? { id: 'contact', label: ask.clergy, kind: 'text', placeholder: ask.clergyPlaceholder }
          : { id: 'contact', label: ask.contact, kind: 'text', hint: ask.contactHint },
        comment,
      ]
    case 'switched': {
      const bodies = sortedOrganizations(directory).filter((entry) => !entry.unconfirmed && !entry.network)
      const same = first('organization') === item?.organization
      return [
        ...choice('organization', ask.organization, withOther(bodies.map((entry) => ({ value: entry.slug, label: organizationShort(entry, lang) })))),
        // Na mesma jurisdição, o que mudou é a diocese.
        { id: 'diocese', label: ask.diocese, kind: 'text', optional: !same },
        ...how,
        comment,
      ]
    }
    case 'position':
      return [
        {
          id: 'position',
          label: ask.position,
          kind: 'chips',
          options: Object.keys(positions).map((value) => ({ value, label: t.report.fields[value as ReportField] })),
        },
        ...(positions[first('position') ?? '']?.() ?? []),
        ...how,
        comment,
      ]
    case 'unfair':
      return [{ id: 'rewrite', label: ask.rewrite, kind: 'long' }]
    case 'other-book': {
      const current = item && bookFor(directory, item.organization, item.church && mainBooks(item.church))
      const books = [...directory.books.values()].filter((book) => current?.fit || book.code !== current?.book.code)
      return [...choice('book', ask.book, withOther(books.map((book) => ({ value: book.code, label: bookName(book, lang) })))), ...how, comment]
    }
    case 'no-book':
      return [...how, comment]
    case 'name':
      return [{ id: 'name', label: ask.name, kind: 'text', start: [item?.name ?? ''], mustChange: true }, ...how, comment]
    case 'duplicate': {
      const near = item
        ? directory.items
            .filter(
              (entry) =>
                entry.kind === 'church' &&
                entry.key !== item.key &&
                (distanceKm(entry, item) < NEARBY_KM || (entry.city && entry.city === item.city && entry.region === item.region)),
            )
            .sort((a, b) => distanceKm(a, item) - distanceKm(b, item))
            .slice(0, 5)
        : []
      return near.length
        ? [...choice('twin', ask.twin, withOther(near.map((entry) => ({ value: entry.slug, label: entry.name })))), comment]
        : [{ id: 'twin', label: ask.twin, kind: 'text' }, comment]
    }
    case 'territory':
    case 'other':
      return [{ id: 'wrong', label: ask.wrong, kind: 'long' }]
  }
  switch (field) {
    case 'emphasis':
      // Na página as duas coisas aparecem juntas: basta a que está errada.
      return organization || item?.kind === 'diocese'
        ? [...positions.tradition!(), ...positions.emphasis!()]
            .map((question) => (question.options ? { ...question, oneOf: 'emphasis' } : question))
            .concat(how, comment)
        : [...positions.emphasis!(), ...how, comment]
    case 'languages': {
      const options = [...languageOptions(item, directory, lang), { value: MORE, label: ask.moreLanguages }]
      return [
        { id: 'languages', label: ask.languages, kind: 'chips', options, max: options.length, hint: ask.all, start: item?.church?.languages ?? [], mustChange: true },
        ...(values.languages?.includes(MORE) ? [{ id: `languages-${OTHER}`, label: ask.otherWhich, kind: 'text' as const }] : []),
        ...how,
        comment,
      ]
    }
    case 'features':
      return [
        {
          id: 'features',
          label: ask.features,
          kind: 'chips',
          options: [...NEED_FEATURES.map((id) => ({ value: id as string, label: t.church.features[id] })), { value: 'none', label: ask.nothing }],
          max: NEED_FEATURES.length + 1,
          hint: ask.all,
          start: featuresOf(item),
          mustChange: true,
        },
        ...how,
        comment,
      ]
    default:
      return [...(positions[field]?.() ?? [{ id: 'wrong', label: ask.wrong, kind: 'long' as const }]), ...how, comment]
  }
}

export const valueOf = (question: ReportQuestion, values: ReportValues): string[] => values[question.id] ?? question.start ?? []
const isAnswered = (question: ReportQuestion, values: ReportValues) => {
  const value = valueOf(question, values).filter((entry) => entry.trim().length > (question.kind === 'long' || question.kind === 'text' ? 1 : 0))
  return value.length > 0 && !(question.mustChange && sameSet(value, question.start ?? []))
}
const sameSet = (one: string[], other: string[]) => one.length === other.length && one.every((entry) => other.includes(entry))

/** As perguntas que ainda impedem o envio. */
export function missingFrom(questions: ReportQuestion[], values: ReportValues): string[] {
  return questions
    .filter((question) => !question.optional && !isAnswered(question, values))
    .filter((question) => !question.oneOf || !questions.some((other) => other.oneOf === question.oneOf && isAnswered(other, values)))
    .map((question) => question.id)
}

/** Corpo de `POST /api/submissions/report`. Sempre em português (`pt`, de `loadText`): quem lê é a equipe. */
export function reportBody(draft: ReportDraft & { contact?: string }, directory: Directory, page: string, lang: Lang, pt: Text) {
  const { item, organization, field, reason, values, contact } = draft
  const church = item?.church
  const questions = questionsFor(draft, directory, pt, 'pt')
  const answers = questions.flatMap((question) => {
    const chosen = valueOf(question, values).filter((value) => value.trim() && (!question.options || (value !== OTHER && value !== MORE)))
    if (!chosen.length) return []
    // O que se escreve em "outra opção" responde à pergunta de cima.
    const asked = questions.find((entry) => question.id === `${entry.id}-${OTHER}`) ?? question
    const answer = chosen.map((value) => question.options?.find((option) => option.value === value)?.label ?? value.trim()).join(', ')
    return [{ id: question.id, question: asked.label, answer, values: chosen }]
  })
  const reasonLabel = reasonsFor(draft, pt).find((entry) => entry.value === reason)?.label
  return {
    churchId: church?.fromSite && church.id ? church.id : null,
    target: {
      kind: item?.kind ?? ('organization' as const),
      slug: item?.slug ?? organization?.slug ?? '',
      country: directory.country.code,
      name: item?.name ?? organizationName(organization, 'pt'),
      place: [item?.kind === 'church' ? cityLabel(item, directory, '') : '', directory.country.names.pt].filter(Boolean).join(', '),
    },
    part: { id: field as string, label: pt.report.fields[field] },
    reason: reasonLabel ? { id: reason, label: reasonLabel } : null,
    current: currentText(draft, directory, pt, 'pt'),
    answers,
    lang,
    contact: contact?.trim() ?? '',
    page,
    website: '',
  }
}

/* ---------- várias correções da mesma página ---------- */

/** Como a pessoa sabe vale para a página toda: pergunta uma vez só. */
const HOW = ['how', 'how-other', 'link']
export const howOf = (values: ReportValues): ReportValues => (values.how?.length ? Object.fromEntries(HOW.flatMap((id) => (values[id] ? [[id, values[id]]] : []))) : {})
/** As perguntas ainda por fazer, quando a pessoa já disse como sabe numa correção anterior. */
export const withoutHow = (questions: ReportQuestion[], known: ReportValues) => (known.how ? questions.filter((question) => !HOW.includes(question.id)) : questions)

/** Onde escolher outro assunto da mesma página. */
export const wholePage = ({ item, organization }: ReportTarget): ReportTarget => ({ field: item?.kind === 'church' ? 'church' : 'page', item, organization })

/** Identifica o aviso no aparelho, para o botão mostrar "Avisado". */
export const reportId = ({ field, item, organization }: ReportTarget) => `${item?.key ?? `organization:${organization?.slug ?? ''}`}/${field}`

/* ---------- pedido livre, na página de correções ---------- */

export type RequestKind = keyof Text['info']['form']['kinds']

export interface RequestDraft {
  kind: RequestKind
  about: string
  message: string
  source: string
  contact: string
}

/** Vai pelo mesmo caminho dos avisos, sem igreja marcada: quem lê a encontra pelo texto. */
export function requestBody(draft: RequestDraft, page: string, lang: Lang, pt: Text) {
  const { form } = pt.info
  return {
    churchId: null,
    target: { kind: 'site' as const, slug: '', country: '', name: draft.about.trim(), place: '' },
    part: { id: draft.kind as string, label: `Pedido: ${form.kinds[draft.kind]}` },
    answers: [
      { id: 'message', question: form.message, answer: draft.message.trim(), values: [draft.message.trim()] },
      { id: 'link', question: form.source, answer: draft.source.trim(), values: [draft.source.trim()] },
    ].filter(({ answer }) => answer),
    lang,
    contact: draft.contact.trim(),
    page,
    website: '',
  }
}
