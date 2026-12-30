import { afterEach, describe, expect, it, vi } from 'vitest'
import { takeTurn } from '../scripts/turn'

/** O mesmo que `directory.turn` faz no banco, com um relógio que só anda quando alguém espera. */
function fakeDatabase() {
  let now = 0
  const row = { holder: '', until: 0, loaded: 0 }
  const call = async ({ p_holder, p_loading, p_done }: Record<string, unknown>) => {
    const mine = row.holder === p_holder || (!p_done && (!row.holder || row.until < now))
    if (mine) Object.assign(row, { holder: p_done ? '' : p_holder, until: now + 180_000, loaded: p_loading ?? row.loaded })
    return { data: { mine, loaded: row.loaded }, error: null }
  }
  const sleep = async (ms: number) => void (now += ms)
  return { row, call, sleep }
}

describe('uma publicação por vez no banco', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  afterEach(() => vi.clearAllMocks())

  it('espera a outra devolver a vez e sabe o que ela carregou', async () => {
    const { row, call, sleep } = fakeDatabase()
    const first = await takeTurn(call, 'primeira', { sleep })
    await first.loading(100)
    let waits = 0
    const second = await takeTurn(call, 'segunda', {
      sleep: async (ms) => {
        await sleep(ms)
        if (++waits === 3) await first.release()
      },
    })
    expect(waits).toBe(3)
    expect(second.loaded).toBe(100)
    expect(row.holder).toBe('segunda')
    await second.release()
    expect(row.holder).toBe('')
  })

  it('não espera para sempre a que caiu no meio', async () => {
    const { row, call, sleep } = fakeDatabase()
    row.holder = 'caiu'
    row.until = 180_000
    const turn = await takeTurn(call, 'próxima', { sleep })
    expect(row.holder).toBe('próxima')
    await turn.release()
  })

  it('desiste quando a outra não termina nunca', async () => {
    const call = async () => ({ data: { mine: false, loaded: 0 }, error: null })
    await expect(takeTurn(call, 'x', { sleep: async () => {} })).rejects.toThrow('ocupa o banco')
  })

  it('segue sem esperar enquanto a função não está no banco, e para se o banco não responde', async () => {
    const missing = async () => ({ data: null, error: { code: 'PGRST202', message: 'não existe' } })
    expect((await takeTurn(missing, 'x', { sleep: async () => {} })).loaded).toBe(0)
    const down = vi.fn(async () => ({ data: null, error: { code: '57014', message: 'tempo esgotado' } }))
    await expect(takeTurn(down, 'x', { sleep: async () => {} })).rejects.toThrow('não respondeu')
    expect(down).toHaveBeenCalledTimes(4)
  })
})
