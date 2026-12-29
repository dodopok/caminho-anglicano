/** Compartilha pelo menu do aparelho ou copia o texto, onde não há menu. */
export function useShare() {
  const { t, notify } = useDirectory()
  return async (title: string, lines: string[], path: string) => {
    const url = location.origin + path
    const text = lines.filter(Boolean).join('\n')
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url })
        return
      } catch (error) {
        if ((error as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      notify(t.common.copied)
    } catch {
      notify(t.common.copyFailed)
    }
  }
}
