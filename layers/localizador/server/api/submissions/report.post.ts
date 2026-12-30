import { createClient } from '@supabase/supabase-js'
import type { ChurchWithJurisdiction } from '~/server/types/supabase'
import { rateLimit, RateLimits } from '~/layers/admin/server/utils/rateLimit'
import { sanitizeForLog } from '~/layers/admin/server/utils/sanitization'
import { sendTelegramNotification } from '~/layers/admin/server/utils/telegram'
import { ChurchReportSchema, formatChurchReport, reportDetails, reportNotice } from '../../utils/churchReport'

/**
 * "Está errado?": aviso de erro de qualquer visitante, sem login. Fica na mesma fila
 * das submissões em lote, para o painel mostrar tudo o que espera revisão num lugar só.
 * Nada muda no site até alguém da equipe corrigir.
 */
export default defineEventHandler(async (event) => {
  await rateLimit(event, RateLimits.PUBLIC_SUBMIT)

  const parsed = ChurchReportSchema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      message: 'Dados inválidos',
      data: parsed.error.issues
    })
  }
  const report = parsed.data

  // Robô: responde como se tivesse dado certo e não grava nada
  if (report.website) return { success: true }

  const config = useRuntimeConfig()
  const supabase = createClient(
    config.public.supabaseUrl as string,
    config.supabaseServiceKey as string
  )

  try {
    let church: ChurchWithJurisdiction | null = null
    if (report.churchId) {
      const { data, error } = await supabase
        .from('churches')
        .select('*, jurisdiction:jurisdictions(*)')
        .eq('id', report.churchId)
        .maybeSingle()
      if (error) throw error
      if (!data) {
        throw createError({ statusCode: 404, message: 'Igreja não encontrada' })
      }
      church = data as unknown as ChurchWithJurisdiction
    }

    const notice = reportNotice(report, church)
    const row = { bulk_data: formatChurchReport(notice), status: 'pending' }
    const save = (values: object) => supabase.from('bulk_church_submissions').insert(values).select('id').single()
    let { data, error } = await save({ ...row, details: reportDetails(report) })
    // Banco ainda sem a coluna `details`: o texto sozinho já traz tudo, e o aviso não se perde.
    if (error?.code === 'PGRST204') ({ data, error } = await save(row))
    if (error) throw error

    // O aviso já está gravado: a pessoa não espera o Telegram
    event.waitUntil(sendTelegramNotification('church_report', { id: data!.id as string, ...notice }))

    return { success: true }
  } catch (error) {
    console.error('Error saving church report:', sanitizeForLog(error))
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    throw createError({ statusCode: 500, message: 'Erro ao enviar o aviso' })
  }
})
