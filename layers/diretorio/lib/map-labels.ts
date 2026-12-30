/** Escolha dos nomes no mapa: cada um perto do seu ponto, sem cobrir ponto nem outro nome. Tudo em pixels. */

export interface LabelRequest {
  key: string
  /** Onde o ponto está na tela. */
  x: number
  y: number
  /** Linhas do nome, já quebradas. */
  title: string[]
  /** Linha menor, embaixo: a jurisdição. */
  detail?: string
}

export type LabelAnchor = 'middle' | 'start' | 'end'

export interface PlacedLabel extends LabelRequest {
  anchor: LabelAnchor
  /** Base da primeira linha. */
  left: number
  top: number
  box: Box
}

type Box = [left: number, top: number, right: number, bottom: number]

export const TITLE_SIZE = 14
export const DETAIL_SIZE = 12
export const LINE_HEIGHT = 16
const GAP = 4

const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
/** Largura aproximada da Source Sans 3 em negrito: medir de verdade custaria um passo a mais por quadro. */
const widthOf = (text: string, size: number) => text.length * size * 0.54

/** O que o losango ou o número de um grupo ocupa. */
export const pinBox = (x: number, y: number, grouped: boolean): Box => (grouped ? [x - 20, y - 20, x + 20, y + 20] : [x - 11, y - 31, x + 11, y + 2])

/** Quebra o nome em até `lines` linhas; o que não cabe vira reticências. */
export function wrapName(name: string, width = 24, lines = 2): string[] {
  const rows: string[] = []
  for (const word of name.split(/\s+/).filter(Boolean)) {
    const row = rows.at(-1)
    if (row !== undefined && `${row} ${word}`.length <= width) rows[rows.length - 1] = `${row} ${word}`
    else rows.push(word)
  }
  if (rows.length <= lines) return rows
  const last = rows[lines - 1]!.replace(/[\s,.;:–-]+$/, '')
  return [...rows.slice(0, lines - 1), `${last}…`]
}

/** Embaixo do ponto; se não couber, à direita, à esquerda ou em cima. Quem vem primeiro na lista tem preferência. */
export function placeLabels(requests: LabelRequest[], pins: Box[]): PlacedLabel[] {
  const placed: PlacedLabel[] = []
  for (const request of requests) {
    const { x, y, title, detail } = request
    const width = Math.max(...title.map((line) => widthOf(line, TITLE_SIZE)), detail ? widthOf(detail, DETAIL_SIZE) : 0)
    const height = (title.length + (detail ? 1 : 0)) * LINE_HEIGHT
    const middle = y - 14 - height / 2
    const options: Array<[LabelAnchor, number, Box]> = [
      ['middle', x, [x - width / 2, y + GAP, x + width / 2, y + GAP + height]],
      ['start', x + 15, [x + 15, middle, x + 15 + width, middle + height]],
      ['end', x - 15, [x - 15 - width, middle, x - 15, middle + height]],
      ['middle', x, [x - width / 2, y - 34 - height, x + width / 2, y - 34]],
    ]
    const free = options.find(([, , box]) => !pins.some((pin) => overlaps(pin, box)) && !placed.some((other) => overlaps(other.box, box)))
    if (free) placed.push({ ...request, anchor: free[0], left: free[1], top: free[2][1] + 12, box: free[2] })
  }
  return placed
}
