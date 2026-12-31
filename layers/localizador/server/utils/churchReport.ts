import { z } from 'zod'
import type { ChurchWithJurisdiction } from '~/server/types/supabase'
import { REPORT_FIELDS, currentValue, reportField, type ReportFieldId } from '../../utils/churchReport'
import { SITE_URL, churchPath } from '../../utils/churchPage'
import { mapChurchRow } from './mapChurch'

const fieldIds = REPORT_FIELDS.map(field => field.id) as [ReportFieldId, ...ReportFieldId[]]

const line = (max: number) => z.string().trim().max(max)
const labelled = z.object({ id: line(40), label: line(160) })

/**
 * Aviso de erro enviado por qualquer visitante. Sem a resposta de quem avisa a equipe não
 * tem o que corrigir: é preciso ao menos uma pergunta respondida ou um texto.
 */
export const ChurchReportSchema = z.object({
  churchId: z.string().uuid().nullable().default(null),
  /** De que página se fala, como o site novo a conhece. */
  target: z.object({
    kind: z.enum(['church', 'diocese', 'organization', 'site']),
    slug: line(200),
    country: line(4),
    name: line(300),
    place: line(200).default('')
  }).nullable().default(null),
  /** Parte da página ("worship", "Como é o domingo") e o que há de errado nela. */
  part: labelled.nullable().default(null),
  reason: labelled.nullable().default(null),
  /** O que a página mostrava. */
  current: line(1200).default(''),
  answers: z.array(z.object({
    id: line(40),
    question: line(200),
    answer: line(1200).min(1),
    values: z.array(line(1200)).max(20).default([])
  })).max(16).default([]),
  lang: z.enum(['pt', 'en', 'es']).default('pt'),
  /** Formulário antigo, ainda usado no rodapé: um campo e um texto. */
  field: z.enum(fieldIds).nullable().default(null),
  message: line(2000).default(''),
  contact: line(200).default(''),
  page: line(300).default(''),
  /** Campo escondido: só robôs preenchem */
  website: z.string().max(500).default('')
}).refine(
  report => report.answers.length > 0 || report.message.length >= 3,
  { message: 'Conte como é o certo', path: ['message'] }
)

export type ChurchReport = z.infer<typeof ChurchReportSchema>

/** Quantas correções da mesma página cabem num envio. */
export const MAX_REPORTS = 15

/** Uma correção, ou várias da mesma página enviadas juntas. Cada uma vira um aviso na fila. */
export const ReportSubmissionSchema = z.union([
  z.object({ reports: z.array(ChurchReportSchema).min(1).max(MAX_REPORTS) }),
  ChurchReportSchema.transform(report => ({ reports: [report] }))
]).refine(
  ({ reports }) => new Set(reports.map(({ churchId, target }) => `${churchId}/${target?.kind}/${target?.slug}`)).size === 1,
  { message: 'As correções são de páginas diferentes', path: ['reports'] }
)

/** O aviso pronto para mostrar: vira o texto do painel e a mensagem do Telegram. */
export interface ReportNotice {
  /** "Paróquia da Trindade", ou vazio quando é sobre o site. */
  name: string
  place: string
  url: string
  part: string
  reason: string
  current: string
  answers: Array<{ id: string, question: string, answer: string }>
  message: string
  contact: string
  lang: ChurchReport['lang']
  sentAt: string
}

/** Começo do texto gravado; o painel reconhece os avisos por ele. */
export const REPORT_PREFIX = 'TIPO: AVISO DE ERRO'

/** Uma linha só: quebras num campo curto não podem imitar outros campos do aviso. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** A página vem do navegador: só vale um caminho do próprio site. As páginas em inglês e em espanhol ficam em findanglican.com. */
function pageUrl(page: string): string {
  if (!/^\/[\w\-./%]*$/.test(page) || page.startsWith('//')) return ''
  return `${/^\/(churches|iglesias)/.test(page) ? 'https://findanglican.com' : SITE_URL}${page}`
}

/** Da igreja que está no painel, o nome e o lugar vêm do banco, nunca do que o navegador enviou. */
export function reportNotice(report: ChurchReport, row: ChurchWithJurisdiction | null, now = new Date()): ReportNotice {
  const church = row && mapChurchRow(row)
  return {
    name: church ? church.name : oneLine(report.target?.name ?? ''),
    place: church ? `${church.city} - ${church.state}` : oneLine(report.target?.place ?? ''),
    url: (/^\/(igrejas|churches|iglesias)\/./.test(report.page) && pageUrl(report.page)) || (church ? `${SITE_URL}${churchPath(church)}` : pageUrl(report.page)),
    part: oneLine(report.part?.label ?? '') || (church ? reportField(report.field)?.label || 'Outra coisa' : ''),
    reason: oneLine(report.reason?.label ?? ''),
    current: report.current || (church ? currentValue(church, report.field) : ''),
    answers: report.answers.map(({ id, question, answer }) => ({ id, question: oneLine(question), answer })),
    message: report.message,
    contact: oneLine(report.contact),
    lang: report.lang,
    sentAt: now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
  }
}

/** "Qual é o nome certo? São Pedro", "Endereço: Rua A". */
const asked = (question: string, answer: string) => `${question}${question.endsWith('?') ? '' : ':'} ${answer}`

/** Texto do aviso como ele fica gravado e aparece no painel. */
export function formatChurchReport(notice: ReportNotice): string {
  const written = [
    ...notice.answers.map(({ question, answer }) => asked(question, answer)),
    notice.message
  ].filter(Boolean)
  return [
    REPORT_PREFIX,
    '---',
    notice.name ? `Igreja: ${[notice.name, notice.place].filter(Boolean).join(', ')}` : 'Sobre: o site em geral',
    notice.url && `Página: ${notice.url}`,
    notice.part && `O que está errado: ${[notice.part, notice.reason].filter(Boolean).join(': ')}`,
    notice.current && `No site hoje: ${oneLine(notice.current)}`,
    '\nO que a pessoa escreveu:',
    ...written,
    '---',
    `Contato: ${notice.contact || 'não deixou'}`,
    { pt: '', en: 'Aviso feito na versão em inglês', es: 'Aviso feito na versão em espanhol' }[notice.lang],
    `Enviado em: ${notice.sentAt}`
  ].filter(Boolean).join('\n')
}

/** O mesmo aviso como dados, com os códigos do quiz, para o painel aplicar a correção. */
export function reportDetails({ website: _website, field: _field, message, ...report }: ChurchReport) {
  return { version: 1, ...report, ...(message && { message }) }
}
