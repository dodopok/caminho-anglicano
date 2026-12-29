/**
 * Tipos de notificação suportados pelo bot do Telegram
 */
type NotificationType = 'church_submission' | 'bulk_submission' | 'church_report'

/**
 * Dados de submissão de igreja: as colunas de `church_submissions`
 */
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

/**
 * Interface para os dados de submissão bulk
 */
export interface BulkSubmissionData {
  id: string
  bulk_data: string
  created_at?: string
}

/**
 * Envia uma notificação para o Telegram quando há uma nova submissão
 * Usa a API HTTP do Telegram diretamente para melhor compatibilidade com serverless
 *
 * @param type - Tipo da notificação (church_submission ou bulk_submission)
 * @param data - Dados da submissão
 */
export async function sendTelegramNotification(
  type: NotificationType,
  data: ChurchSubmissionData | BulkSubmissionData
): Promise<void> {
  const config = useRuntimeConfig()

  // Verifica se as credenciais do Telegram estão configuradas
  const botToken = config.telegramBotToken
  const chatId = config.telegramChatId

  if (!botToken || !chatId) {
    console.warn('⚠️  Telegram bot token ou chat ID não configurados. Notificação não enviada.')
    return
  }

  try {
    // Formata a mensagem de acordo com o tipo
    const message = formatMessage(type, data)

    // Envia a mensagem usando a API HTTP do Telegram
    // Usa fetch() nativo (Node.js 18+) para máxima compatibilidade com serverless
    const telegramApiUrl = `https://api.telegram.org/bot${botToken}/sendMessage`

    const response = await fetch(telegramApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML'
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Telegram API error (${response.status}): ${errorText}`)
    }

    console.log(`✅ Notificação do Telegram enviada: ${type}`)
  } catch (error) {
    // Não falha o request principal se houver erro ao enviar notificação
    console.error('❌ Erro ao enviar notificação do Telegram:', error)
  }
}

/**
 * As mensagens usam parse_mode HTML: um "&" ou "<" no nome de uma igreja faria o
 * Telegram recusar a mensagem inteira, e a notificação se perderia.
 */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Uma linha da mensagem. Campo vazio não aparece; texto de várias linhas começa na
 * linha de baixo e é cortado, porque o Telegram aceita até 4096 caracteres por mensagem.
 */
function field(label: string, value?: string | null): string {
  const text = value?.trim()
  if (!text) return ''
  const short = text.length > 400 ? `${text.slice(0, 400)}...` : text
  return `${label}${short.includes('\n') ? '\n' : ' '}${escapeHtml(short)}`
}

/**
 * Formata a mensagem de acordo com o tipo de notificação
 */
export function formatMessage(
  type: NotificationType,
  data: ChurchSubmissionData | BulkSubmissionData
): string {
  const timestamp = new Date().toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short'
  })

  if (type === 'church_submission') {
    const church = data as ChurchSubmissionData
    const links = [church.website, church.instagram, church.youtube, church.spotify].filter(Boolean).join('\n')

    return [
      '🏛️ <b>Nova Submissão de Igreja!</b>',
      '',
      ...[
        field('📝 <b>Nome:</b>', church.name),
        field('⛪ <b>Jurisdição:</b>', church.jurisdiction),
        field('📍 <b>Endereço:</b>', church.address),
        field('🕯️ <b>Horários:</b>', church.schedules),
        field('✝️ <b>Clero:</b>', church.pastors),
        field('ℹ️ <b>Sobre:</b>', church.description),
        field('🔗 <b>Links:</b>', links),
        field('👤 <b>E-mail de quem enviou:</b>', church.responsible_email),
      ].filter(Boolean),
      '',
      `🆔 <b>ID:</b> ${church.id}`,
      `🕐 <b>Data/Hora:</b> ${timestamp}`,
      '',
      '<i>Acesse o painel admin para revisar e aprovar.</i>',
    ].join('\n')
  }

  if (type === 'bulk_submission') {
    const bulkData = data as BulkSubmissionData
    const preview = bulkData.bulk_data.length > 100
      ? bulkData.bulk_data.substring(0, 100) + '...'
      : bulkData.bulk_data

    return `
📦 <b>Nova Submissão BULK!</b>

👀 <b>Preview:</b>
${escapeHtml(preview)}

🆔 <b>ID:</b> ${bulkData.id}
🕐 <b>Data/Hora:</b> ${timestamp}

<i>Acesse o painel admin para revisar e processar.</i>
    `.trim()
  }

  if (type === 'church_report') {
    const report = (data as BulkSubmissionData).bulk_data.split('\n').slice(2).join('\n')
    // O Telegram aceita até 4096 caracteres por mensagem
    const text = report.length > 3000 ? `${report.slice(0, 3000)}...` : report

    return `
⚑ <b>Aviso de erro no site</b>

${escapeHtml(text)}

<i>No painel, está em Lotes e Avisos de Erro.</i>
    `.trim()
  }

  return 'Notificação desconhecida'
}
