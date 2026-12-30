import { prefersStill } from '../../diretorio/lib/motion'

/** Um número que sobe até o valor, uma vez, em meio segundo. */
export function useCountUp(target: () => number) {
  const shown = ref(prefersStill() ? target() : 0)
  let frame = 0
  watch(target, (to) => {
    cancelAnimationFrame(frame)
    if (prefersStill()) return void (shown.value = to)
    const from = shown.value
    const start = performance.now()
    const step = (now: number) => {
      const part = Math.min(1, (now - start) / 520)
      shown.value = Math.round(from + (to - from) * (1 - (1 - part) ** 3))
      if (part < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }, { immediate: true })
  onBeforeUnmount(() => cancelAnimationFrame(frame))
  return shown
}
