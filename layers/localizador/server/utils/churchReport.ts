import { z } from 'zod'
import type { ChurchWithJurisdiction } from '~/server/types/supabase'
import { REPORT_FIELDS, currentValue, reportField, type ReportFieldId } from '../../utils/churchReport'
import { SITE_URL, churchPath } from '../../utils/churchPage'
import { mapChurchRow } from './mapChurch'

const fieldIds = REPORT_FIELDS.map(field => field.id) as [ReportFieldId, ...ReportFieldId[]]

/**
 * Aviso de erro enviado por qualquer visitante. Só pede o mínimo: em qual campo
 * de qual igreja está o erro, ou, sem igreja, um texto.
 */
export const ChurchReportSchema = z.object({
  churchId: z.string().uuid().nullable().default(null),
  field: z.enum(fieldIds).nullable().default(null),
  message: z.string().trim().max(2000).default(''),
  contact: z.string().trim().max(200).default(''),
  page: z.string().trim().max(300).default(''),
  /** Campo escondido: só robôs preenchem */
  website: z.string().max(500).default('')
}).refine(
  report => (report.churchId && report.field && report.field !== 'outro') || report.message.length >= 3,
  { message: 'Conte o que está errado', path: ['message'] }
)

export type ChurchReport = z.infer<typeof ChurchReportSchema>

/** Começo do texto gravado; o painel reconhece os avisos por ele. */
export const REPORT_PREFIX = 'TIPO: AVISO DE ERRO'

/** Uma linha só: quebras num campo curto não podem imitar outros campos do aviso. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * Texto do aviso como ele chega no painel e no Telegram. Os dados da igreja vêm do
 * banco, nunca do que o navegador enviou.
 */
export function formatChurchReport(report: ChurchReport, row: ChurchWithJurisdiction | null, now = new Date()): string {
  const lines: string[] = [REPORT_PREFIX, '---']

  if (row) {
    const church = mapChurchRow(row)
    lines.push(
      `Igreja: ${church.name}, ${church.city} - ${church.state}`,
      `Página: ${SITE_URL}${churchPath(church)}`,
      `O que está errado: ${reportField(report.field)?.label || 'Outra coisa'}`
    )
    const current = currentValue(church, report.field)
    if (current) lines.push(`No site hoje: ${oneLine(current)}`)
  } else {
    lines.push('Sobre: o site em geral')
    if (report.page.startsWith('/')) lines.push(`Página: ${SITE_URL}${oneLine(report.page)}`)
  }

  lines.push(
    '',
    'O que a pessoa escreveu:',
    report.message || '(não escreveu nada, só apontou o campo)',
    '---',
    `Contato: ${oneLine(report.contact) || 'não deixou'}`,
    `Enviado em: ${now.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}`
  )

  return lines.join('\n')
}
