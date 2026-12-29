import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database'
import { mapChurchRow } from '../../../utils/mapChurch'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'ID da igreja é obrigatório'
    })
  }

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
      .eq('id', id)
      .single()

    if (error) {
      throw error
    }

    if (!data) {
      throw createError({
        statusCode: 404,
        message: 'Igreja não encontrada'
      })
    }

    return mapChurchRow(data)
  } catch (error) {
    console.error('Error fetching church:', error)
    throw createError({
      statusCode: 500,
      message: 'Erro ao buscar igreja'
    })
  }
})
