import type { ReportFieldId } from '../../localizador/utils/churchReport'
import { answersOf, cityLabel, organizationName, type Directory, type Item } from './directory'
import { capitalize } from './normalize'
import { bookFor, bookName } from './ordo'
import { byDay, joinTimes } from './schedule'
import { churchLinks } from './seo'
import { textFor, type Text } from './text'
import type { Answers, Lang, Organization } from './types'
import { clergyLine } from './translate'

/** Campo da página em que a pessoa tocou em "Está errado?". */
export type ReportField =
  'schedule' | 'address' | 'contact' | 'organization' | 'church' | 'page' | 'book' | 'worship' | 'emphasis' | 'ordination' | 'marriage' | 'quiz'

export interface ReportTarget {
  field: ReportField
  item?: Item
  organization?: Organization
}

/** O que ajuda a resolver mais rápido, conforme o motivo. Sempre opcional. */
export type ReportDetail = 'time' | 'day' | 'address' | 'link' | 'text' | 'organization' | 'book'

const DETAILS: Record<string, ReportDetail> = {
  'time-changed': 'time',
  'time-missing': 'time',
  'no-service': 'day',
  moved: 'address',
  incomplete: 'address',
  'wrong-pin': 'text',
  'broken-link': 'text',
  'clergy-changed': 'link',
  'contact-missing': 'text',
  switched: 'organization',
  position: 'link',
  unfair: 'text',
  'better-source': 'link',
  'position-changed': 'link',
  'other-book': 'book',
  closed: 'link',
  duplicate: 'text',
  name: 'text',
  territory: 'text',
  other: 'text',
}

export const detailFor = (reason: string, field: ReportField): ReportDetail | null => DETAILS[reason] ?? (field === 'quiz' ? 'link' : null)

/** Na página toda, escolher um assunto leva aos motivos daquele assunto. */
const SUBJECTS: Partial<Record<ReportField, string[]>> = {
  church: ['schedule', 'address', 'contact', 'organization'],
  page: ['worship', 'emphasis', 'ordination', 'marriage'],
}

export const subjectOf = (field: ReportField, reason: string): ReportField | null => (SUBJECTS[field]?.includes(reason) ? (reason as ReportField) : null)

export function reasonsFor({ field, item }: ReportTarget, t: Text): Array<{ value: string; label: string }> {
  const { reasons } = t.report
  if (field === 'quiz')
    return t.quiz.questions
      .filter((question) => ['worship', 'emphasis', 'tradition', 'ordination', 'marriage'].includes(question.id))
      .map((question) => ({ value: question.id, label: question.label }))
  if (field === 'schedule' && item && !item.services.length) {
    return [
      { value: 'time-missing', label: t.report.iKnowTime },
      { value: 'closed', label: reasons.schedule.closed },
    ]
  }
  const group = field in reasons ? reasons[field as keyof typeof reasons] : reasons.position
  return Object.entries(group).map(([value, label]) => ({ value, label }))
}

const degreesText = (degrees: string[][] | undefined, label: (value: string) => string) => (degrees?.[0] ?? []).map(label).join(', ')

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
            .map(({ day, times }) => `${capitalize(t.days.long[day]!)} ${joinTimes(times, t)}`)
            .join('\n')
        : ''
    case 'address':
      return item ? [item.church?.address, cityLabel(item, directory, t.church.cityUnknown)].filter(Boolean).join('\n') : ''
    case 'contact':
      return item
        ? [...churchLinks(item, t.common.website).map((link) => link.name), clergyLine(item.church?.clergy ?? [], lang)].filter(Boolean).join(', ')
        : ''
    case 'organization':
      return item ? organizationName(directory.organizations.get(item.organization), lang) : ''
    case 'book': {
      const found = item && bookFor(directory, item.organization, item.church?.books)
      return found ? bookName(found.book, lang) : ''
    }
    case 'worship': {
      const options = t.quiz.questions.find((question) => question.id === 'worship')?.options ?? []
      return degreesText(answers.worship?.value, (value) => options.find((option) => option.value === value)?.label ?? value)
    }
    case 'emphasis':
      return traditionText(answers, t)
    case 'ordination':
      return t.ordinationSentences[answers.ordination?.value ?? 'unknown']
    case 'marriage':
      return t.marriageSentences[answers.marriage?.value ?? 'unknown']
    default:
      return ''
  }
}

export interface ReportDraft extends ReportTarget {
  reason: string
  detail?: string
  contact?: string
}

/** Onde o aviso cai no painel de hoje (layers/localizador/utils/churchReport.ts). */
function legacyField({ field, reason }: ReportDraft): ReportFieldId {
  if (reason === 'closed' || reason === 'moved') return 'fechou'
  if (reason === 'name' || field === 'organization') return 'nome'
  if (reason === 'clergy-changed') return 'lideranca'
  if (field === 'schedule') return 'horarios'
  if (field === 'address') return 'endereco'
  if (field === 'contact') return 'links'
  return 'outro'
}

/** Corpo de `POST /api/submissions/report`. Sempre em português: quem lê é a equipe. */
export function reportBody(draft: ReportDraft, page: string, lang: Lang) {
  const pt = textFor('pt')
  const reason = reasonsFor(draft, pt).find((entry) => entry.value === draft.reason)?.label ?? draft.reason
  const name = draft.item?.name ?? draft.organization?.names.pt ?? ''
  const church = draft.item?.church
  const known = Boolean(church?.fromSite && church.id)
  return {
    churchId: known ? church!.id! : null,
    field: legacyField(draft),
    message: [
      known ? '' : `Sobre: ${name}`,
      `${pt.report.fields[draft.field]}: ${reason}`,
      draft.detail ? `O certo, segundo a pessoa: ${draft.detail}` : '',
      lang === 'en' ? '(aviso feito na versão em inglês)' : '',
    ]
      .filter(Boolean)
      .join('\n'),
    contact: draft.contact ?? '',
    page,
    website: '',
  }
}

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
export function requestBody(draft: RequestDraft, page: string, lang: Lang) {
  return {
    churchId: null,
    field: null,
    message: [
      `Pedido: ${textFor('pt').info.form.kinds[draft.kind]}`,
      draft.about.trim() && `Sobre: ${draft.about.trim()}`,
      draft.message.trim(),
      draft.source.trim() && `Fonte: ${draft.source.trim()}`,
      lang === 'en' && '(pedido feito na versão em inglês)',
    ]
      .filter(Boolean)
      .join('\n'),
    contact: draft.contact.trim(),
    page,
    website: '',
  }
}
