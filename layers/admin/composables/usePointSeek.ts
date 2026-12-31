import type { Ref } from 'vue'
import { normalize } from '../../diretorio/lib/normalize'
import type { ChurchForm } from '../lib/form'
import { addressQuery, pickPlace, pointDistance, SAME_PLACE_KM } from '../lib/place'
import type { FoundPlace, PanelCountry } from '../lib/types'

/** `same`: o ponto que a ficha já tem é o do endereço novo. `missing`: quem administra precisa olhar. */
export type PointState = 'idle' | 'searching' | 'found' | 'same' | 'missing'

interface Seek {
  form: Ref<ChurchForm>
  from: Ref<ChurchForm>
  country: () => PanelCountry
  /** Igreja nova escolhe o ponto na tela, não aqui. */
  active: () => boolean
  /** Procurar mesmo com o endereço igual: a pessoa avisou que o ponto está errado. */
  force: () => boolean
}

const WAIT = 900
const pointOf = ({ lat, lng }: Pick<ChurchForm, 'lat' | 'lng'>) => `${lat},${lng}`

/**
 * Endereço novo com o ponto antigo leva as pessoas ao lugar errado. Quando o endereço muda, o
 * ponto é procurado sozinho e entra nas mudanças; marcado à mão, fica o de quem marcou.
 */
export function usePointSeek({ form, from, country, active, force }: Seek) {
  const state = ref<PointState>('idle')
  /** Quanto o ponto andou, em km. */
  const moved = ref<number | null>(null)
  /** O mais parecido que apareceu, quando nenhum era certo. */
  const guess = shallowRef<FoundPlace | null>(null)
  /** O endereço que já foi resolvido: pela busca ou por quem administra. */
  const settled = ref('')
  const placedHere = ref('')

  const keyOf = (value: ChurchForm) => normalize(`${value.address} ${value.city}`)
  const key = computed(() => keyOf(form.value))
  const wanted = computed(() => active() && Boolean(form.value.address.trim()) && (force() || key.value !== keyOf(from.value)))
  const byHand = computed(() => ![pointOf(from.value), placedHere.value].includes(pointOf(form.value)))
  const stale = computed(() => wanted.value && !byHand.value && settled.value !== key.value)

  const put = ({ lat, lng }: FoundPlace, approximate = false) => {
    Object.assign(form.value, { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)), unplaced: false, approximate })
    placedHere.value = pointOf(form.value)
  }
  const putBack = () => {
    if (placedHere.value && placedHere.value === pointOf(form.value)) {
      const { lat, lng, approximate, unplaced } = from.value
      Object.assign(form.value, { lat, lng, approximate, unplaced })
    }
    placedHere.value = ''
  }

  let running: { key: string, done: Promise<void> } | null = null
  async function look(asked: string) {
    state.value = 'searching'
    guess.value = null
    let places: FoundPlace[] = []
    try {
      places = await panelApi<FoundPlace[]>('geocode', { query: { q: addressQuery(form.value, country().regions), country: country().country.code }, retry: 0 })
    }
    catch {
      // Sem resposta é como não achar: quem administra decide.
    }
    if (asked !== key.value || !stale.value) return
    putBack()
    // Um ponto só aproximado de antes não serve para dizer que o novo está perto.
    const place = pickPlace(places, from.value.approximate ? { ...form.value, unplaced: true } : form.value)
    if (!place) {
      guess.value = places[0] ?? null
      state.value = 'missing'
      return
    }
    const distance = pointDistance(from.value, place)
    settled.value = asked
    moved.value = Number.isFinite(distance) ? distance : null
    if (distance < SAME_PLACE_KM) state.value = 'same'
    else {
      put(place)
      state.value = 'found'
    }
  }
  function seek(): Promise<void> {
    if (!stale.value || state.value === 'missing') return Promise.resolve()
    if (running?.key === key.value) return running.done
    const asked = key.value
    const done = look(asked).finally(() => running?.done === done && (running = null))
    running = { key: asked, done }
    return done
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  watch(key, () => {
    clearTimeout(timer)
    state.value = 'idle'
    if (!wanted.value) return putBack()
    timer = setTimeout(() => void seek(), WAIT)
  })
  // O aviso marcado depois pode dizer que o ponto está errado sem mudar o endereço.
  watch(force, () => void seek())
  watch(from, () => {
    settled.value = placedHere.value = ''
    state.value = 'idle'
  })
  onMounted(() => void seek())
  onBeforeUnmount(() => clearTimeout(timer))

  /** O ponto fica onde está, por decisão de quem administra. */
  const keep = () => {
    settled.value = key.value
    state.value = 'idle'
  }
  const useGuess = () => {
    if (!guess.value) return
    put(guess.value, Boolean(guess.value.approximate))
    keep()
  }
  /** Antes de publicar: espera a busca e diz se ainda falta alguém olhar o ponto. */
  async function ready(): Promise<boolean> {
    clearTimeout(timer)
    await seek()
    return !stale.value
  }

  return { state: computed(() => (byHand.value && state.value !== 'searching' ? 'idle' : state.value)), moved, guess, keep, useGuess, ready }
}
