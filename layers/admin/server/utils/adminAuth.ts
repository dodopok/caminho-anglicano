import type { H3Event } from 'h3'
import { createClient } from '@supabase/supabase-js'

/** Quem o Supabase confirmou há pouco não é conferido de novo a cada pedido. */
const KEEP_MS = 60_000
const confirmed = new Map<string, { at: number, email: string }>()

async function emailOf(token: string): Promise<string | null> {
  const known = confirmed.get(token)
  if (known && Date.now() - known.at < KEEP_MS) return known.email
  const config = useRuntimeConfig()
  const supabase = createClient(config.public.supabaseUrl as string, config.supabaseServiceKey as string, { auth: { persistSession: false } })
  const { data, error } = await supabase.auth.getUser(token)
  // Sessão vencida ou inválida: 401. Serviço fora do ar não pode parecer "saiu da conta".
  if (error && (error.status ?? 500) >= 500) throw createError({ statusCode: 503, message: 'Não consegui conferir a sua entrada. Tente de novo.' })
  const email = data?.user?.email
  if (error || !email) return null
  if (confirmed.size > 50) confirmed.clear()
  confirmed.set(token, { at: Date.now(), email })
  return email
}

/** O e-mail de quem administra; 401 sem uma entrada válida, 403 se a conta é outra. */
export async function requireAdmin(event: H3Event): Promise<string> {
  if (typeof event.context.adminEmail === 'string') return event.context.adminEmail
  const { adminEmail } = useRuntimeConfig()
  const token = getHeader(event, 'authorization')?.match(/^Bearer (.+)$/)?.[1]
  const email = token ? await emailOf(token) : null
  if (!email) throw createError({ statusCode: 401, message: 'Entre de novo para continuar.' })
  if (!adminEmail || email.toLowerCase() !== String(adminEmail).toLowerCase()) throw createError({ statusCode: 403, message: 'Esta conta não tem acesso ao painel.' })
  event.context.adminEmail = email
  return email
}
