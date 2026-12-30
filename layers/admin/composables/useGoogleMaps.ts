/** O pouco da API do Google Maps que o painel usa. */
export interface MapsPoint { lat: () => number, lng: () => number }
interface MapsEvent { latLng?: MapsPoint }
export interface MapsMarker { setPosition: (at: { lat: number, lng: number }) => void, setMap: (map: MapsMap | null) => void, addListener: (name: string, run: (event: MapsEvent) => void) => void }
export interface MapsMap { panTo: (at: { lat: number, lng: number }) => void, setZoom: (zoom: number) => void, addListener: (name: string, run: (event: MapsEvent) => void) => void }
export interface Maps {
  Map: new (element: HTMLElement, options: object) => MapsMap
  Marker: new (options: object) => MapsMarker
}

let loaded: Promise<Maps> | undefined

/** Carrega o Google Maps uma vez, só quando um mapa aparece. */
export function useGoogleMaps(): Promise<Maps> {
  const key = useRuntimeConfig().public.googleMapsApiKey as string | undefined
  if (!key) return Promise.reject(new Error('Sem a chave do Google Maps'))
  return (loaded ??= new Promise<Maps>((done, fail) => {
    const scope = window as unknown as { google?: { maps?: Maps }, pnMapsReady?: () => void, gm_authFailure?: () => void }
    if (scope.google?.maps?.Map) return done(scope.google.maps)
    scope.pnMapsReady = () => done(scope.google!.maps!)
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&language=pt-BR&callback=pnMapsReady`
    script.async = true
    script.onerror = () => {
      loaded = undefined
      fail(new Error('O Google Maps não carregou'))
    }
    document.head.append(script)
  }))
}
