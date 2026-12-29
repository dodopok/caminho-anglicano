import { hasMap, withBackground, type CountryMap, type MapFile } from '../lib/map-shapes'

/** Contornos do país da página, carregados só no aparelho. */
export function useCountryMap() {
  const { directory } = useDirectory()
  const map = shallowRef<CountryMap | null>(null)
  onMounted(async () => {
    const { country } = directory.value
    if (!hasMap(country)) return
    try {
      const [shapes, world] = await Promise.all([
        loadFile<MapFile>(`mapas/${country.code}`),
        country.code === 'BR' ? [] : loadFile<Array<[string, string]>>('mapas/mundo'),
      ])
      map.value = withBackground(country, shapes, world)
    } catch {
      // Sem o desenho, a lista de estados e a busca continuam ali.
    }
  })
  return map
}
