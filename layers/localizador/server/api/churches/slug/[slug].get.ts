import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database'
import { mapChurchRow } from '../../../utils/mapChurch'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const slug = getRouterParam(event, 'slug')

  if (!slug) {
    throw createError({
      statusCode: 400,
      message: 'Slug é obrigatório'
    })
  }

  // Criar cliente Supabase no servidor
  const supabase = createClient<Database>(
    config.public.supabaseUrl,
    config.supabaseServiceKey as string
  )

  try {
    const { data, error } = await supabase
      .from('churches')
      .select(`
        *,
        jurisdiction:jurisdictions(*)
      `)
      .eq('slug', slug)
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        throw createError({
          statusCode: 404,
          message: 'Igreja não encontrada'
        })
      }
      throw error
    }

    return mapChurchRow(data)
  } catch (error) {
    console.error('Error fetching church by slug:', error)
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 500,
      message: 'Erro ao buscar igreja'
    })
  }
})
