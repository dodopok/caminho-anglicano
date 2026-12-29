import type { Lang } from '../types'
import { en } from './en'
import { pt } from './pt'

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

const texts: Record<Lang, Text> = { pt, en }

export const textFor = (lang: Lang): Text => texts[lang]
