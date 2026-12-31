import type { Lang } from '../../diretorio/lib/types'
import { parseSubmissionNotice } from '../utils/submissionNotice'
import type { Section } from './form'
import type { InboxItem, ReportBody, ReportDetails, Submission } from './types'

/** Um aviso ou mensagem pronto para mostrar, venha como dados ou só como texto. */
export interface Notice {
  title: string
  place: string
  part: string
  reason: string
  current: string
  answers: Array<{ question: string, answer: string }>
  /** O que veio sem uma pergunta por cima. */
  message: string
  /** E-mail ou telefone de quem avisou, ou vazio. */
  contact: string
  /** Página onde a pessoa disse ter visto o certo. */
  link: string
  url: string
  /** Língua da página de onde a pessoa escreveu. */
  lang: Lang
}

const NO_CONTACT = /^n[ãa]o (deixou|informado)/i
const SITES = { pt: 'https://caminhoanglicano.com.br', en: 'https://findanglican.com' }
/** O cadastro e o aviso antigo dizem a língua no texto. */
export const writtenIn = (text = ''): Lang => (/versão em inglês/.test(text) ? 'en' : /versão em espanhol/.test(text) ? 'es' : 'pt')
const isWeb = (value: string) => /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(value)

export const valuesOf = (details: ReportDetails | null | undefined, id: string): string[] => {
  const answer = details?.answers?.find((entry) => entry.id === id)
  return answer?.values?.length ? answer.values : answer?.answer ? [answer.answer] : []
}

const pagePath = (page = '') => (/^\/[\w\-./%]*$/.test(page) && !page.startsWith('//') ? page : '')

export function noticeOf({ text, details }: ReportBody): Notice {
  if (details?.version) {
    const page = pagePath(details.page)
    const link = valuesOf(details, 'link')[0]?.trim() ?? ''
    return {
      title: details.target?.name || (details.target?.kind === 'site' ? 'O site em geral' : 'Mensagem de visitante'),
      place: details.target?.place ?? '',
      part: details.part?.label ?? '',
      reason: details.reason?.label ?? '',
      current: details.current ?? '',
      answers: (details.answers ?? []).map(({ question, answer }) => ({ question, answer })),
      message: details.message ?? '',
      contact: details.contact?.trim() ?? '',
      link: isWeb(link) ? link : '',
      url: page && `${/^\/(churches|iglesias)/.test(page) ? SITES.en : SITES.pt}${page}`,
      lang: details.lang ?? 'pt',
    }
  }
  const header = parseSubmissionNotice(text)
  const read = (label: string) => text.match(new RegExp(`^${label}: (.+)$`, 'm'))?.[1]?.trim() ?? ''
  if (!header) return { ...EMPTY, title: 'Lista de igrejas', message: text.trim() }
  const written = text.match(/(?:O que a pessoa escreveu|Mensagem|MENSAGEM|Coment[áa]rio):\s*([\s\S]*?)(?:\n---|\nContato:|$)/i)?.[1]?.trim()
  const [church = '', ...place] = header.subject.split(', ')
  const [part = '', ...reason] = (header.field ?? '').split(': ')
  const contact = read('Contato') || read('E-mail') || read('Email')
  return {
    ...EMPTY,
    title: church,
    place: place.join(', '),
    part,
    reason: reason.join(': '),
    current: read('No site hoje').replace(/ \| /g, '\n'),
    message: written || text.replace(/^TIPO: .+$/m, '').replace(/^---$/gm, '').trim(),
    contact: NO_CONTACT.test(contact) ? '' : contact,
    link: (written ?? '').match(/https?:\/\/[^\s"'<>]+/)?.[0]?.replace(/[.,;)]+$/, '') ?? '',
    url: header.url ?? '',
    lang: writtenIn(text),
  }
}
const EMPTY: Notice = { title: '', place: '', part: '', reason: '', current: '', answers: [], message: '', contact: '', link: '', url: '', lang: 'pt' }

/** Uma linha para a lista: o que a pessoa disse, no essencial. */
export function summaryOf(item: InboxItem): { title: string, place: string, line: string } {
  if (item.source === 'church') {
    const body = item.body as Submission
    return { title: body.name, place: body.address.replace(/^Cidade: /, ''), line: [body.jurisdiction, body.schedules?.split('\n')[0]].filter(Boolean).join(' · ') }
  }
  const notice = noticeOf(item.body)
  const said = notice.answers.find(({ answer }) => answer)?.answer ?? notice.message
  return { title: item.church?.name ?? notice.title, place: notice.place, line: [[notice.part, notice.reason].filter(Boolean).join(': '), said.split('\n')[0]].filter(Boolean).join(' · ') }
}

const PARTS: Record<string, Section> = {
  schedule: 'services', address: 'place', contact: 'contact', organization: 'identity', worship: 'positions', emphasis: 'positions', tradition: 'positions', ordination: 'positions',
  marriage: 'positions', profile: 'positions', quiz: 'positions', book: 'more', languages: 'more', features: 'more',
}
const REASONS: Record<string, Section> = { name: 'identity', switched: 'identity', closed: 'status', duplicate: 'status', 'clergy-changed': 'clergy', moved: 'place', 'wrong-pin': 'place' }
const WORDS: Array<[RegExp, Section]> = [
  [/hor[áa]rio|culto/i, 'services'], [/endere[çc]o|mapa/i, 'place'], [/telefone|site|contato|rede/i, 'contact'], [/pastor|clero/i, 'clergy'],
  [/nome|jurisdi|diocese/i, 'identity'], [/domingo|[êe]nfase|ordena|casamento|tradi/i, 'positions'], [/livro|idioma/i, 'more'], [/fech/i, 'status'],
]

/** A parte da ficha a abrir para corrigir. */
export function sectionOf({ details }: ReportBody, notice: Notice): Section | null {
  return REASONS[details?.reason?.id ?? ''] ?? PARTS[details?.part?.id ?? ''] ?? WORDS.find(([pattern]) => pattern.test(`${notice.part} ${notice.reason}`))?.[1] ?? null
}
