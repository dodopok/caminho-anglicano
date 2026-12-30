import type { ReportNotice } from '~/layers/localizador/server/utils/churchReport'

/** Igreja nova: as colunas de `church_submissions`. */
export interface ChurchSubmissionData {
  id: string
  name: string
  jurisdiction?: string | null
  address?: string | null
  schedules?: string | null
  description?: string | null
  pastors?: string | null
  responsible_email?: string | null
  website?: string | null
  instagram?: string | null
  youtube?: string | null
  spotify?: string | null
}

export interface BulkSubmissionData {
  id: string
  bulk_data: string
}

/** Aviso de erro: o que a pessoa contou, já conferido por `reportNotice`. */
export type ChurchReportData = ReportNotice & { id: string }

interface Notifications {
  church_submission: ChurchSubmissionData
  bulk_submission: BulkSubmissionData
  church_report: ChurchReportData
}
type NotificationType = keyof Notifications

/** Onde cada coisa se resolve no painel. */
const PANEL = 'https://caminhoanglicano.com.br/portal-do-douglas'
const PANEL_PAGES: Record<NotificationType, (id: string) => string> = {
  church_submission: () => `${PANEL}/submissions`,
  bulk_submission: () => `${PANEL}/bulk-submissions`,
  church_report: () => `${PANEL}/bulk-submissions`
}

/** O Telegram aceita 4096 caracteres por mensagem; sobra espaço para o título e o rodapé. */
const MAX_BODY = 3200
const MAX_FIELD = 600

interface Message {
  text: string
  buttons: Array<{ text: string, url: string }>
}

/**
 * As mensagens usam parse_mode HTML: um "&" ou "<" no nome de uma igreja faria o
 * Telegram recusar a mensagem inteira, e a notificação se perderia.
 */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)
const bold = (text: string) => `<b>${escapeHtml(text)}</b>`

/** Pergunta em negrito e a resposta embaixo, fácil de ler no celular. Sem resposta, não aparece. */
function field(label: string, value?: string | null): string {
  const text = value?.trim()
  return text ? `${bold(label)}\n${escapeHtml(cut(text, MAX_FIELD))}` : ''
}

/** Junta os blocos até o limite; o que não couber está no painel. */
function join(blocks: string[]): string {
  const kept: string[] = []
  let length = 0
  for (const block of blocks.filter(Boolean)) {
    // O Telegram conta "&amp;" como um caractere só.
    length += block.replace(/&(amp|lt|gt);/g, '&').length + 2
    if (length > MAX_BODY) return [...kept, '<i>O resto está no painel.</i>'].join('\n\n')
    kept.push(block)
  }
  return kept.join('\n\n')
}

const now = () => new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

const builders: { [Type in NotificationType]: (data: Notifications[Type]) => Message } = {
  church_report: (report) => {
    const page = [report.name && bold(cut(report.name, 300)), report.place && escapeHtml(report.place)].filter(Boolean).join('\n')
    const [first, ...rest] = report.answers
    return {
      text: join([
        `⚑ ${bold(`Aviso de erro${report.part && `: ${report.part}`}`)}${report.reason && `\n${escapeHtml(report.reason)}`}`,
        page || 'Sobre o site em geral',
        field('Hoje no site', report.current),
        first ? `✅ ${field(first.question, first.answer)}` : '',
        ...rest.map(({ question, answer }) => field(question, answer)),
        field('O que a pessoa escreveu', report.message),
        `${field('Contato', report.contact || 'Não deixou')}`,
        `<i>${report.sentAt}${report.english ? ', pela versão em inglês' : ''}</i>`
      ]),
      buttons: [
        ...(report.url ? [{ text: 'Ver a página', url: report.url }] : []),
        { text: 'Abrir no painel', url: PANEL_PAGES.church_report(report.id) }
      ]
    }
  },

  church_submission: (church) => {
    const links = [church.website, church.instagram, church.youtube, church.spotify].filter(Boolean).join('\n')
    const optional = { Horários: church.schedules, Clero: church.pastors, 'Site ou redes': links }
    const absent = Object.entries(optional).filter(([, value]) => !value?.trim()).map(([label]) => label.toLowerCase())
    return {
      text: join([
        `⛪ ${bold('Igreja nova para conferir')}`,
        `${bold(cut(church.name, 300))}${church.address ? `\n${escapeHtml(cut(church.address, MAX_FIELD))}` : ''}`,
        field('Jurisdição', church.jurisdiction),
        field('Horários', church.schedules),
        field('Clero', church.pastors),
        field('Site ou redes', links),
        field('Sobre a igreja', church.description),
        absent.length ? `${bold('Não preencheu')}\n${absent.join(', ')}` : '',
        field('E-mail de quem enviou', church.responsible_email),
        `<i>${now()}</i>`
      ]),
      buttons: [{ text: 'Conferir no painel', url: PANEL_PAGES.church_submission(church.id) }]
    }
  },

  bulk_submission: (list) => ({
    text: join([
      `📦 ${bold('Lista de igrejas para conferir')}`,
      field('Começo da lista', list.bulk_data),
      `<i>${now()}</i>`
    ]),
    buttons: [{ text: 'Abrir no painel', url: PANEL_PAGES.bulk_submission(list.id) }]
  })
}

/** Texto e botões de cada notificação. */
export function buildMessage<Type extends NotificationType>(type: Type, data: Notifications[Type]): Message {
  return builders[type](data)
}

/**
 * Avisa a equipe no Telegram. Usa a API HTTP direto, que funciona bem em serverless.
 * Falhar aqui nunca derruba o pedido da pessoa: o que ela enviou já está gravado.
 */
export async function sendTelegramNotification<Type extends NotificationType>(type: Type, data: Notifications[Type]): Promise<void> {
  const { telegramBotToken, telegramChatId } = useRuntimeConfig()
  if (!telegramBotToken || !telegramChatId) {
    console.warn('⚠️  Telegram bot token ou chat ID não configurados. Notificação não enviada.')
    return
  }

  try {
    const { text, buttons } = buildMessage(type, data)
    const send = (extra: object) => fetch(`https://api.telegram.org/bot${telegramBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramChatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra })
    })
    let response = await send({ reply_markup: { inline_keyboard: [buttons] } })
    // Um endereço que o Telegram não aceita num botão não pode calar o aviso.
    if (response.status === 400) response = await send({})
    if (response.ok) console.log(`✅ Notificação do Telegram enviada: ${type}`)
    else console.error(`Telegram API error (${response.status}): ${await response.text()}`)
  } catch (error) {
    console.error('❌ Erro ao enviar notificação do Telegram:', error)
  }
}
