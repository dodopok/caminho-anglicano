import { isRefresh, REFRESH_HEADER } from '../../lib/refresh'
import { forgetDirectory } from '../utils/directory'

/** O painel corrigiu algo e pede a página de novo: o que esta função guardou na memória não vale mais. */
export default defineEventHandler((event) => {
  const header = getHeader(event, REFRESH_HEADER)
  if (header && isRefresh(header, useRuntimeConfig(event).supabaseServiceKey as string)) forgetDirectory()
})
