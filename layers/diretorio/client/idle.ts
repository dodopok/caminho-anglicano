/** Quando o aparelho estiver à toa; o Safari não tem `requestIdleCallback`. */
export const whenIdle = (work: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(work, { timeout: 5000 }) : setTimeout(work, 1200))

const FIRST_TOUCH = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const

/**
 * No primeiro toque, tecla ou rolagem de quem está na página. Robô de busca não faz nada
 * disso, e quase todo acesso é de robô: o que só serve a quem mexe na página espera por aqui.
 */
export function onFirstTouch(work: () => void) {
  const options = { capture: true, passive: true } as const
  const cancel = () => FIRST_TOUCH.forEach((name) => removeEventListener(name, run, options))
  const run = () => {
    cancel()
    work()
  }
  FIRST_TOUCH.forEach((name) => addEventListener(name, run, options))
  return cancel
}
