/** Avisos já enviados deste aparelho, para o botão mostrar "Avisado". */
export function useDirectoryReports() {
  const sent = useState<string[]>('directory-reports', () => [])
  onMounted(() => {
    if (!sent.value.length) sent.value = deviceStorage.read<string[]>('reports', [])
  })
  const remember = (id: string) => {
    if (sent.value.includes(id)) return
    sent.value = [...sent.value, id]
    deviceStorage.write('reports', sent.value)
  }
  return { sent, remember }
}
