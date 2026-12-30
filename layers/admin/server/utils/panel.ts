import type { H3Event } from 'h3'
import type { z } from 'zod'
import { createClient } from '@supabase/supabase-js'

/** Erros que as funções do banco escrevem para a pessoa ler (supabase/migrations/directory_panel.sql). */
const TOLD: Record<string, number> = { P0001: 409, P0002: 404 }

/** Chama uma função `directory_panel_*`, liberada só para a chave de serviço. */
export async function callPanel<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const config = useRuntimeConfig()
  const supabase = createClient(config.public.supabaseUrl as string, config.supabaseServiceKey as string, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    const status = TOLD[error.code]
    if (!status) console.error(`Error calling ${name}:`, error.code, error.message)
    throw createError({ statusCode: status ?? 503, message: status ? error.message : 'O banco não respondeu. Tente de novo em instantes.' })
  }
  return data as T
}

const check = <S extends z.ZodTypeAny>(schema: S, value: unknown): z.output<S> => {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw createError({ statusCode: 400, message: `Dado inválido em ${issue?.path.join('.') || 'algum campo'}: ${issue?.message ?? ''}` })
}

export const bodyOf = async <S extends z.ZodTypeAny>(event: H3Event, schema: S) => check(schema, await readBody(event))
export const queryOf = <S extends z.ZodTypeAny>(event: H3Event, schema: S) => check(schema, getQuery(event))
