/**
 * Uma publicação por vez no banco. Duas ao mesmo tempo, carregando e copiando 27 mil fichas,
 * fizeram o banco parar de responder em 30/12/2026. A vez fica numa linha do banco
 * (`supabase/migrations/directory_turn.sql`), vale por 3 minutos e é renovada durante o
 * trabalho: a publicação que cai no meio não segura as próximas.
 */
interface Answer {
  mine: boolean
  /** Hora do commit carregado por último. */
  loaded: number
}
type Call = (args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>

export interface Turn {
  loaded: number
  /** Anota o commit que vai ser carregado. */
  loading: (commit: number) => Promise<void>
  release: () => Promise<void>
}

const NOT_THERE = 'PGRST202'
const FREE: Turn = { loaded: 0, loading: async () => {}, release: async () => {} }
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export async function takeTurn(call: Call, holder: string, { every = 15_000, patience = 30 * 60_000, sleep = pause } = {}): Promise<Turn> {
  /** Uma consulta que falha é tentada de novo; na quarta vez o banco está fora do ar, e carregar só pioraria. */
  const ask = async (args: Record<string, unknown> = {}): Promise<Answer | null> => {
    for (let attempt = 1; ; attempt++) {
      const { data, error } = await call({ p_holder: holder, ...args })
      if (!error) return data as Answer
      if (error.code === NOT_THERE) return null
      if (attempt === 4) throw new Error(`o banco não respondeu ao pedido de vez: ${error.message}`)
      await sleep(attempt * 10_000)
    }
  }

  let answer = await ask()
  if (!answer) {
    console.warn('Vez: a função directory_turn ainda não está no banco; seguindo sem esperar.')
    return FREE
  }
  for (let waited = 0; !answer.mine; waited += every) {
    if (waited >= patience) throw new Error('outra publicação ocupa o banco há tempo demais.')
    if (!waited) console.log('Vez: outra publicação está usando o banco; esperando ela terminar.')
    await sleep(every)
    answer = (await ask()) ?? answer
  }

  const renewal = setInterval(() => void ask().catch(() => {}), 60_000)
  renewal.unref?.()
  return {
    loaded: answer.loaded,
    loading: async (commit) => void (await ask({ p_loading: commit || null })),
    async release() {
      clearInterval(renewal)
      // Sem conseguir devolver, a vez vence sozinha.
      await ask({ p_done: true }).catch(() => {})
    },
  }
}
