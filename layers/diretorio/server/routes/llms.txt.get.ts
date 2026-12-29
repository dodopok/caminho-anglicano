import { renderLlms } from '../../lib/llms'
import type { Lang } from '../../lib/types'

export default defineEventHandler(async (event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return renderLlms(await getCountries(), useRuntimeConfig(event).public.directorySites as Record<Lang, string>)
})
