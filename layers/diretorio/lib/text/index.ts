import type { Lang } from '../types'
import type { pt } from './pt'

/** Números de um país, para os textos. */
export interface Counts {
  /** Igrejas, ou dioceses onde ainda não há igrejas. */
  i: number
  /** Jurisdições, sem contar as independentes. */
  j: number
  /** Há comunidades sem jurisdição entre elas. */
  independents?: boolean
  /** "342 igrejas", para o meio de uma frase. */
  list?: string
}

export type Pair = [string, string]
export type FaqItem = [string, string | ((n: Counts) => string)]

export interface QuestionOption {
  value: string
  label: string
  hint?: string
}

export interface Question {
  id: string
  label: string
  title: string
  hint?: string
  /** O que diz o botão de quem não quer responder. */
  skip?: string
  /** Quantas respostas dá para marcar; ausente = uma. */
  max?: number
  /** A pessoa pode dizer que este ponto decide. */
  decisive?: boolean
  options?: QuestionOption[]
}

export type Text = typeof pt

/**
 * Cada página traz só os textos do idioma dela: `/igrejas` os de `pt.ts`, `/churches` os de
 * `en.ts` e `/iglesias` os de `es.ts` (`provideText`, nas três páginas). Quem precisa do outro idioma depois, como o aviso
 * de erro, que sempre segue em português para a equipe, pede com `loadText`.
 */
const texts: Partial<Record<Lang, Text>> = {}

export const provideText = (lang: Lang, text: Text) => void (texts[lang] = text)

export function textFor(lang: Lang): Text {
  const text = texts[lang]
  if (!text) throw new Error(`Os textos de "${lang}" ainda não foram carregados (provideText ou loadText).`)
  return text
}

const load: Record<Lang, () => Promise<Text>> = {
  pt: async () => (await import('./pt')).pt,
  en: async () => (await import('./en')).en,
  es: async () => (await import('./es')).es,
}

export async function loadText(lang: Lang): Promise<Text> {
  return (texts[lang] ??= await load[lang]())
}
