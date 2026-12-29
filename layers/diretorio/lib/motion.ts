/** A pessoa pediu menos movimento no aparelho. */
export const prefersStill = () => import.meta.client && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Celular e tablet em pé: a lista e o mapa se alternam, e a busca abre em tela cheia. */
export const isCompact = () => import.meta.client && innerWidth <= 900

export function animate(element: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (!element || prefersStill() || !('animate' in element)) return
  element.animate(frames, { easing: 'cubic-bezier(.22,.9,.24,1)', ...options })
}

/** Entrada de uma tela: curta, só com opacidade e deslocamento, que não travam no celular. */
export function enterScreen(app: HTMLElement, atTop: boolean) {
  animate(app, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
  if (!atTop) return
  // O que é fixo na tela fica parado: dentro de um bloco deslocado, perderia o lugar.
  const blocks = app.querySelectorAll(':scope > :not(.tray, .busca), :scope > .busca > .in > :not(#bvis)')
  for (const block of [...blocks].slice(0, 3)) animate(block, [{ transform: 'translateY(12px)' }, { transform: 'none' }], { duration: 320 })
}
