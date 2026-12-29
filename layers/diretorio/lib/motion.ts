/** A pessoa pediu menos movimento no aparelho. */
export const prefersStill = () => import.meta.client && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Celular e tablet em pé: a lista e o mapa se alternam, e a busca abre em tela cheia. */
export const isCompact = () => import.meta.client && innerWidth <= 900

export function animate(element: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (!element || prefersStill() || !('animate' in element)) return
  element.animate(frames, { easing: 'cubic-bezier(.22,.9,.24,1)', ...options })
}

/** Troca de tela com a transição do navegador, onde existe. */
export function withTransition(change: () => void | Promise<void>) {
  if (!document.startViewTransition || prefersStill()) return void change()
  const transition = document.startViewTransition(change)
  transition.ready.catch(() => {})
  transition.finished.catch(() => {})
}
