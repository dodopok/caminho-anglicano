import {
  Map as StreetMap,
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type LayerSpecification,
  type StyleSpecification,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { Lang } from '../lib/types'

/**
 * Ruas, bairros, rios e parques que aparecem embaixo dos pontos quando o mapa está perto.
 * Dados do OpenStreetMap servidos pelo OpenFreeMap (grátis, sem chave), desenhados aqui nas
 * cores do site. Este arquivo pesa: só `DirMap.vue` o importa, e só quando alguém chega perto.
 */
export interface Streets {
  follow(view: { center: [lng: number, lat: number]; zoom: number }): void
  /** Lugares já ocupados pelos nomes das igrejas, para as ruas não escreverem por cima. */
  reserve(boxes: Array<{ center: [lng: number, lat: number]; lines: number; width: number }>): void
  resize(): void
  destroy(): void
}

const TILES = 'https://tiles.openfreemap.org'

const LIGHT = {
  land: '#f7efe5',
  town: '#f2e7d9',
  park: '#e3e2c6',
  wood: '#dfe0c4',
  water: '#cfdcdc',
  building: '#eadccb',
  minor: '#ffffff',
  major: '#ffffff',
  motorway: '#f3d3a6',
  edge: '#dcc8b2',
  rail: '#cbb7a2',
  border: '#b79f88',
  text: '#6b5546',
  strong: '#4a3325',
  waterText: '#56777a',
  halo: '#fbf5ec',
}
const DARK: typeof LIGHT = {
  land: '#2c1e15',
  town: '#33231a',
  park: '#2f301f',
  wood: '#2b2d1d',
  water: '#1a2526',
  building: '#3a291d',
  minor: '#4b3628',
  major: '#5c4331',
  motorway: '#7a532e',
  edge: '#20150e',
  rail: '#5a4637',
  border: '#7d6552',
  text: '#c9b5a2',
  strong: '#f0e2d2',
  waterText: '#8fb0b2',
  halo: '#24170f',
}

const REGULAR = ['Noto Sans Regular']
const BOLD = ['Noto Sans Bold']
const ITALIC = ['Noto Sans Italic']

/** Largura que cresce com o zoom, como nos mapas de rua. */
const grow = (...stops: number[]): ExpressionSpecification => ['interpolate', ['exponential', 1.4], ['zoom'], ...stops] as unknown as ExpressionSpecification
const classIs = (...names: string[]): FilterSpecification => ['match', ['get', 'class'], names, true, false]

function styleFor(lang: Lang, dark: boolean): StyleSpecification {
  const c = dark ? DARK : LIGHT
  const name: ExpressionSpecification = ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']]
  const streetName: ExpressionSpecification = ['coalesce', ['get', 'name:latin'], ['get', 'name']]
  const from = { source: 'streets' } as const
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const
  const halo = { 'text-halo-color': c.halo, 'text-halo-width': 1.4 }

  const road = (id: string, classes: string[], minzoom: number, color: string, width: number[]): LayerSpecification[] => [
    { id: `${id}-edge`, type: 'line', ...from, 'source-layer': 'transportation', minzoom, filter: classIs(...classes), layout: round, paint: { 'line-color': c.edge, 'line-width': grow(...width.map((value, index) => (index % 2 ? value + 1.4 : value))) } },
    { id, type: 'line', ...from, 'source-layer': 'transportation', minzoom, filter: classIs(...classes), layout: round, paint: { 'line-color': color, 'line-width': grow(...width) } },
  ]
  const place = (id: string, classes: string[], minzoom: number, maxzoom: number, size: number[], strong: boolean): LayerSpecification => ({
    id,
    type: 'symbol',
    ...from,
    'source-layer': 'place',
    minzoom,
    maxzoom,
    filter: classIs(...classes),
    layout: { 'text-field': name, 'text-font': strong ? BOLD : REGULAR, 'text-size': grow(...size), 'text-max-width': 8, 'text-padding': 6, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] },
    paint: { 'text-color': strong ? c.strong : c.text, ...halo },
  })
  const roads = [
    ...road('minor', ['minor', 'service', 'track'], 12.5, c.minor, [12.5, 0.4, 15, 3, 17, 9]),
    ...road('tertiary', ['tertiary', 'secondary'], 9.5, c.major, [9.5, 0.5, 13, 2.2, 17, 13]),
    ...road('primary', ['primary', 'trunk'], 7.5, c.major, [7.5, 0.6, 13, 3.4, 17, 16]),
    ...road('motorway', ['motorway'], 6, c.motorway, [6, 0.7, 13, 4, 17, 18]),
  ]

  return {
    version: 8,
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      streets: { type: 'vector', url: `${TILES}/planet` },
      taken: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      { id: 'homes', type: 'fill', ...from, 'source-layer': 'landuse', filter: classIs('residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': c.town } },
      { id: 'wood', type: 'fill', ...from, 'source-layer': 'landcover', filter: classIs('wood'), paint: { 'fill-color': c.wood, 'fill-opacity': 0.6 } },
      { id: 'park', type: 'fill', ...from, 'source-layer': 'landcover', minzoom: 11, filter: classIs('grass'), paint: { 'fill-color': c.park, 'fill-opacity': 0.8 } },
      { id: 'river', type: 'line', ...from, 'source-layer': 'waterway', paint: { 'line-color': c.water, 'line-width': grow(9, 0.6, 17, 5) } },
      { id: 'water', type: 'fill', ...from, 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water } },
      { id: 'building', type: 'fill', ...from, 'source-layer': 'building', minzoom: 14.5, paint: { 'fill-color': c.building } },
      { id: 'path', type: 'line', ...from, 'source-layer': 'transportation', minzoom: 15, filter: classIs('path'), paint: { 'line-color': c.edge, 'line-width': 1.2, 'line-dasharray': [2, 2] } },
      // Primeiro todas as bordas, depois os miolos: assim os cruzamentos ficam abertos.
      ...roads.filter(({ id }) => id.endsWith('-edge')),
      ...roads.filter(({ id }) => !id.endsWith('-edge')),
      { id: 'rail', type: 'line', ...from, 'source-layer': 'transportation', minzoom: 11, filter: classIs('rail', 'transit'), paint: { 'line-color': c.rail, 'line-width': 1, 'line-dasharray': [4, 3] } },
      {
        id: 'border',
        type: 'line',
        ...from,
        'source-layer': 'boundary',
        filter: ['all', ['<=', ['coalesce', ['get', 'admin_level'], 99], 4], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]],
        paint: { 'line-color': c.border, 'line-width': 1, 'line-dasharray': [4, 2] },
      },
      // Os nomes de cima da lista têm preferência sobre os de baixo quando falta espaço: por isso a ordem é ao contrário.
      { id: 'water-name', type: 'symbol', ...from, 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': name, 'text-font': ITALIC, 'text-size': 12, 'text-max-width': 6 }, paint: { 'text-color': c.waterText, ...halo } },
      { id: 'minor-name', type: 'symbol', ...from, 'source-layer': 'transportation_name', minzoom: 14.5, filter: classIs('minor', 'service'), layout: { 'symbol-placement': 'line', 'text-field': streetName, 'text-font': REGULAR, 'text-size': grow(14.5, 11, 17, 13) }, paint: { 'text-color': c.text, ...halo } },
      { id: 'major-name', type: 'symbol', ...from, 'source-layer': 'transportation_name', minzoom: 12.5, filter: classIs('motorway', 'trunk', 'primary', 'secondary', 'tertiary'), layout: { 'symbol-placement': 'line', 'text-field': streetName, 'text-font': REGULAR, 'text-size': grow(12.5, 11, 17, 14) }, paint: { 'text-color': c.text, ...halo } },
      place('quarter', ['neighbourhood', 'quarter', 'hamlet', 'isolated_dwelling'], 13, 17, [13, 11, 16, 14], false),
      place('suburb', ['suburb'], 11, 16.5, [11, 11.5, 15, 15], false),
      place('village', ['village'], 10, 16, [10, 11.5, 15, 16], false),
      place('town', ['town'], 7.5, 15, [7.5, 11.5, 14, 18], false),
      place('city', ['city'], 4, 14, [6, 12, 13, 22], true),
      // Invisível: guarda o lugar dos pontos e dos nomes das igrejas, que o DirMap desenha por cima.
      { id: 'taken', type: 'symbol', source: 'taken', layout: { 'text-field': ['get', 'space'], 'text-font': REGULAR, 'text-size': 14, 'text-line-height': 1.15, 'text-max-width': 100, 'text-padding': 0, 'text-allow-overlap': true }, paint: { 'text-opacity': 0 } },
    ],
  }
}

let ready = false

/** Falha (sem WebGL, sem rede) chama `lost`: o mapa volta ao desenho dos estados. */
export function openStreets(container: HTMLElement, lang: Lang, dark: boolean, view: Parameters<Streets['follow']>[0], shown: () => void, lost: () => void): Streets {
  if (!ready) setWorkerUrl(new URL(workerUrl, location.href).href)
  ready = true
  const map = new StreetMap({
    container,
    style: styleFor(lang, dark),
    ...view,
    // Os gestos são do DirMap, e o crédito fica na barra dele.
    interactive: false,
    attributionControl: false,
    fadeDuration: 150,
  })
  let loaded = false
  map.once('load', () => {
    loaded = true
    shown()
  })
  map.on('error', ({ error }) => {
    console.warn('Mapa de ruas:', error?.message)
    // Um azulejo que falha depois não derruba o resto; sem o começo não há o que mostrar.
    if (!loaded) lost()
  })
  map.on('webglcontextlost', lost)
  let waiting: Parameters<Streets['reserve']>[0] | null = null
  const reserve = (boxes: Parameters<Streets['reserve']>[0]) => {
    const source = map.getSource<GeoJSONSource>('taken')
    if (!source) {
      waiting = boxes
      return
    }
    source.setData({
      type: 'FeatureCollection',
      features: boxes.map(({ center, lines, width }) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: center },
        // "n" da Noto Sans em 14 px tem perto de 8,5 px.
        properties: { space: Array.from({ length: lines }, () => 'n'.repeat(Math.ceil(width / 8.5))).join('\n') },
      })),
    })
  }
  map.once('styledata', () => {
    if (waiting) reserve(waiting)
    waiting = null
  })
  return {
    follow: (next) => void map.jumpTo(next),
    reserve,
    resize: () => void map.resize(),
    destroy: () => map.remove(),
  }
}
