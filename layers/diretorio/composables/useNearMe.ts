import { emptyFilters, nearestCity, type Place } from '../lib/search'

/** Mais longe que isso da cidade mais próxima, a pessoa está em outro país. */
const OUTSIDE_KM = 120

/** Pede a localização do aparelho; ela fica só no navegador. */
export function useNearMe(choose?: (place: Place) => void) {
  const { goSearch, loadCities } = useDirectory()
  const status = ref<'idle' | 'locating' | 'failed'>('idle')
  const use = choose ?? ((place: Place) => goSearch(emptyFilters({ place })))

  const locate = () =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) reject(new Error('unsupported'))
      else navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, maximumAge: 300000 })
    })

  const start = async () => {
    status.value = 'locating'
    try {
      const [{ coords }, cities] = await Promise.all([locate(), loadCities()])
      const point = { lat: coords.latitude, lng: coords.longitude }
      const near = nearestCity(cities, point)
      if (!near || near.distance > OUTSIDE_KM) throw new Error('outside')
      status.value = 'idle'
      use({ ...near.city, ...point })
    } catch {
      status.value = 'failed'
    }
  }
  return { status, start }
}
