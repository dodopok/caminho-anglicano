import type { InfoView } from '../routes'

/** Um item de lista vem num vetor; `[texto](endereço)` vira link, e `[texto](corrections)` leva a outra destas páginas. */
export type InfoBlock = string | string[]

export interface InfoPage {
  /** O resumo, no alto da página. */
  points: string[]
  sections: Array<{ title: string; blocks: InfoBlock[] }>
}

export type InfoPages = Record<InfoView, InfoPage>

/** Quando os textos mudaram pela última vez. */
export const INFO_UPDATED = '2026-12-29'

export type InfoPart = { text: string; href?: string }

/** Separa os links do resto do texto. */
export function infoParts(text: string): InfoPart[] {
  return text
    .split(/(\[[^\]]+\]\([^)]+\))/)
    .filter(Boolean)
    .map((part) => {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      return link ? { text: link[1]!, href: link[2]! } : { text: part }
    })
}
