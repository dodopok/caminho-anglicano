<script setup lang="ts">
import type { ChurchForm } from '../lib/form'
import { mapsLink, parsePoint } from '../lib/place'
import type { FoundPlace, PanelCountry } from '../lib/types'
import type { MapsMap, MapsMarker } from '../composables/useGoogleMaps'

/** Endereço e ponto no mapa: acha pelo endereço, aceita um link colado e deixa arrastar o pino. */
const props = defineProps<{ country: PanelCountry }>()
const form = defineModel<ChurchForm>({ required: true })
const { notify } = usePanel()

const canvas = useTemplateRef<HTMLElement>('canvas')
let map: MapsMap | null = null
let marker: MapsMarker | null = null
const mapState = ref<'loading' | 'ready' | 'off'>('loading')
const placed = computed(() => form.value.lat !== null && form.value.lng !== null && !form.value.unplaced)

function setPoint(lat: number, lng: number, approximate = false) {
  Object.assign(form.value, { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)), unplaced: false, approximate })
}
function show() {
  if (!map || !marker) return
  const { lat, lng } = form.value
  if (lat === null || lng === null) return marker.setMap(null)
  marker.setMap(map)
  marker.setPosition({ lat, lng })
  map.panTo({ lat, lng })
}
onMounted(async () => {
  try {
    const maps = await useGoogleMaps()
    if (!canvas.value) return
    const center = { lat: form.value.lat ?? -15, lng: form.value.lng ?? -50 }
    map = new maps.Map(canvas.value, { center, zoom: placed.value ? 16 : form.value.lat === null ? 4 : 10, disableDefaultUI: true, zoomControl: true, gestureHandling: 'cooperative', clickableIcons: false })
    marker = new maps.Marker({ map, position: center, draggable: true })
    marker.addListener('dragend', ({ latLng }) => latLng && setPoint(latLng.lat(), latLng.lng()))
    map.addListener('click', ({ latLng }) => latLng && setPoint(latLng.lat(), latLng.lng()))
    mapState.value = 'ready'
    show()
  }
  catch {
    mapState.value = 'off'
  }
})
watch(() => [form.value.lat, form.value.lng], show)

/* ---------- achar pelo endereço ---------- */

const searching = ref(false)
const found = ref<FoundPlace[] | null>(null)
const regionName = computed(() => props.country.regions.find((region) => region.code === form.value.region)?.names.pt)
/** `quiet`: a busca que a tela faz sozinha não reclama se não der certo. */
async function search(quiet = false) {
  const query = [form.value.address, form.value.city, regionName.value, form.value.postalCode].map((part) => part?.trim()).filter(Boolean).join(', ')
  if (query.length < 3) return quiet || notify('Escreva o endereço ou a cidade primeiro.', { tone: 'bad' })
  searching.value = true
  found.value = null
  try {
    const places = await panelApi<FoundPlace[]>('geocode', { query: { q: query, country: props.country.country.code }, retry: 0 })
    found.value = places
    if (places.length === 1) take(places[0]!)
  }
  catch (error) {
    if (!quiet) notify(problemOf(error), { tone: 'bad' })
  }
  finally {
    searching.value = false
  }
}
/** Fica com o ponto e completa só o que estava vazio. */
function take(place: FoundPlace) {
  setPoint(place.lat, place.lng, Boolean(place.approximate))
  if (!form.value.city && place.city) form.value.city = place.city
  if (!form.value.postalCode && place.postalCode) form.value.postalCode = place.postalCode
  if (!form.value.region) form.value.region = props.country.regions.find((region) => region.code === place.region || region.names.pt === place.regionName || region.names.en === place.regionName)?.code ?? ''
  map?.setZoom(place.approximate ? 13 : 17)
}
defineExpose({ search })

const pasted = ref('')
function onPaste() {
  if (!pasted.value.trim()) return
  const point = parsePoint(pasted.value)
  if (!point) return
  setPoint(point.lat, point.lng)
  map?.setZoom(17)
  pasted.value = ''
}
const badPaste = computed(() => (pasted.value.trim().length > 6 && !parsePoint(pasted.value) ? (/goo\.gl|maps\.app/.test(pasted.value) ? 'Link curto não traz o ponto. Abra-o e copie o endereço inteiro do navegador.' : 'Não achei um ponto aqui.') : ''))
</script>

<template>
  <div class="pn-place">
    <div class="pn-grid">
      <label class="pn-field pn-full"><span>Endereço</span><input v-model="form.address" maxlength="500" placeholder="Rua, número e bairro" autocomplete="off" /></label>
      <label class="pn-field"><span>Cidade</span><input v-model="form.city" maxlength="120" autocomplete="off" /></label>
      <label v-if="country.regions.length" class="pn-field"><span>Estado ou região</span>
        <select v-model="form.region"><option value="">Não sei</option><option v-for="region in country.regions" :key="region.code" :value="region.code">{{ region.names.pt }}</option></select>
      </label>
      <label class="pn-field"><span>{{ country.country.code === 'BR' ? 'CEP' : 'Código postal' }}</span><input v-model="form.postalCode" maxlength="20" autocomplete="off" /></label>
      <label class="pn-field"><span>Bairro ou povoado</span><input v-model="form.area" maxlength="160" placeholder="Só quando não há rua" autocomplete="off" /></label>
    </div>
    <div class="pn-map" :class="`is-${mapState}`">
      <div ref="canvas" class="pn-map-canvas" />
      <p v-if="mapState === 'loading'" class="pn-map-note"><span class="pn-spin" />Abrindo o mapa</p>
      <p v-else-if="mapState === 'off'" class="pn-map-note"><PnIcon name="map" />O mapa não abriu. Use a busca ou cole o link do Google Maps.</p>
      <p class="pn-map-tag">
        <PnIcon name="pin" />
        <template v-if="placed">{{ form.lat!.toFixed(5) }}, {{ form.lng!.toFixed(5) }}<template v-if="form.approximate"> (só a região)</template></template>
        <template v-else>Sem ponto certo no mapa</template>
        <a v-if="placed" :href="mapsLink(form.lat!, form.lng!)" target="_blank" rel="noopener">Abrir</a>
      </p>
    </div>
    <div class="pn-map-tools">
      <button type="button" class="bt p3" :disabled="searching" @click="search()"><span v-if="searching" class="pn-spin" /><PnIcon v-else name="target" />Achar pelo endereço</button>
      <label class="pn-field pn-grow"><span class="pn-sr">Link do Google Maps ou coordenadas</span><input v-model="pasted" placeholder="Ou cole um link do Google Maps" autocomplete="off" @input="onPaste" /></label>
    </div>
    <p v-if="badPaste" class="pn-warn">{{ badPaste }}</p>
    <p v-else-if="mapState === 'ready'" class="mut peq">Arraste o pino ou toque no mapa para acertar o ponto.</p>
    <ul v-if="found && found.length !== 1" class="pn-found">
      <li v-if="!found.length" class="mut">Nenhum lugar com esse endereço. Tente só a rua e a cidade.</li>
      <li v-for="place in found" :key="`${place.lat}${place.lng}`"><button type="button" @click="take(place), (found = null)"><PnIcon name="pin" /><span>{{ place.label }}<small v-if="place.approximate">só a região</small></span></button></li>
    </ul>
  </div>
</template>
