import { createHash, timingSafeEqual } from 'node:crypto'

/** Cabeçalho com que a Vercel refaz na hora uma página guardada (Prerender Functions, `bypassToken`). */
export const REFRESH_HEADER = 'x-prerender-revalidate'

/**
 * O segredo que manda refazer uma página. Sai da chave do banco, que o build e o servidor já
 * têm: não há outra variável para configurar, e a chave não pode ser lida de volta por ele.
 */
export const refreshToken = (serviceKey: string) => createHash('sha256').update(`refazer-pagina:${serviceKey}`).digest('hex')

export function isRefresh(header: string | undefined, serviceKey: string): boolean {
  if (!header || !serviceKey) return false
  const expected = Buffer.from(refreshToken(serviceKey))
  const sent = Buffer.from(header)
  return sent.length === expected.length && timingSafeEqual(sent, expected)
}
