import type { Item } from '../lib/directory'

/** "Está tudo certo": fica no aparelho e conta como evento, sem mandar dados da pessoa. */
export function useChurchConfirmation() {
  const confirmed = useState<string[]>('directory-confirmed', () => [])
  onMounted(() => {
    if (!confirmed.value.length) confirmed.value = deviceStorage.read<string[]>('confirmed', [])
  })
  const confirm = (item: Item) => {
    confirmed.value = [...confirmed.value, item.key]
    deviceStorage.write('confirmed', confirmed.value)
    const { gtag } = window as Window & { gtag?: (...args: unknown[]) => void }
    gtag?.('event', 'church_confirmed', { church: item.slug })
  }
  return { confirmed, confirm }
}
