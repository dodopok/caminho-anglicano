import { pt } from '../../diretorio/lib/text/pt'
import type { Answers, Topic } from '../../diretorio/lib/types'
import type { EventKind, InboxKind } from './types'

const optionsOf = (id: string) => pt.quiz.questions.find((question) => question.id === id)?.options ?? []
const sentences = (all: Record<string, string>) => Object.entries(all).filter(([value]) => value !== 'unknown').map(([value, label]) => ({ value, label, hint: undefined as string | undefined }))

export interface PositionTopic {
  id: Topic
  label: string
  /** Quantas dá para marcar; 1 = uma frase só. */
  max: number
  options: Array<{ value: string, label: string, hint?: string }>
}

/** As perguntas do quiz, com as mesmas palavras do site. */
export const POSITIONS: PositionTopic[] = [
  { id: 'worship', label: pt.topics.worship, max: 2, options: optionsOf('worship') },
  { id: 'emphasis', label: pt.topics.emphasis, max: 2, options: optionsOf('emphasis') },
  { id: 'tradition', label: pt.filters.tradition, max: 3, options: optionsOf('tradition') },
  { id: 'ordination', label: pt.topics.ordination, max: 1, options: sentences(pt.ordinationSentences) },
  { id: 'marriage', label: pt.topics.marriage, max: 1, options: sentences(pt.marriageSentences) },
]

/** A resposta em palavras: "Solene; em parte, Tradicional". */
export function answerText(topic: Topic, value: unknown): string {
  const position = POSITIONS.find((entry) => entry.id === topic)
  const label = (code: unknown) => position?.options.find((option) => option.value === code)?.label ?? String(code)
  if (!Array.isArray(value)) return value ? label(value) : ''
  const [main = [], some = []] = value as string[][]
  return [main.map(label).join(', '), some.length ? `em parte, ${some.map(label).join(', ')}` : ''].filter(Boolean).join('; ')
}

export const answerOf = (answers: Answers | undefined, topic: Topic) => answers?.[topic]?.value ?? null

export const LINKS = {
  website: { label: 'Site', placeholder: 'https://' },
  phone: { label: 'Telefone', placeholder: '+55 11 3000-0000' },
  whatsapp: { label: 'WhatsApp', placeholder: '+55 11 90000-0000' },
  instagram: { label: 'Instagram', placeholder: 'https://www.instagram.com/' },
  facebook: { label: 'Facebook', placeholder: 'https://www.facebook.com/' },
  youtube: { label: 'YouTube', placeholder: 'https://www.youtube.com/' },
  spotify: { label: 'Spotify', placeholder: 'https://open.spotify.com/' },
  bluesky: { label: 'Bluesky', placeholder: 'https://bsky.app/profile/' },
} as const
export type LinkKind = keyof typeof LINKS

export const FEATURES = pt.church.features

export const KINDS: Record<InboxKind, { one: string, many: string, icon: 'flag' | 'church' | 'list' }> = {
  report: { one: 'Aviso de erro', many: 'Avisos', icon: 'flag' },
  church: { one: 'Igreja nova', many: 'Cadastros', icon: 'church' },
  message: { one: 'Mensagem', many: 'Mensagens', icon: 'list' },
}

export const EVENTS: Record<EventKind, string> = {
  edited: 'Corrigida', created: 'Publicada', hidden: 'Tirada do site', restored: 'De volta ao site', profile: 'Posições corrigidas', resolved: 'Resolvido', dismissed: 'Descartado',
}

export const SITE = { pt: 'https://caminhoanglicano.com.br', en: 'https://findanglican.com' }
