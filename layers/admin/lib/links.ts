import type { LinkKind } from './labels'

/** Onde fica o perfil de quem escreveu só "@nome". */
const PROFILES: Partial<Record<LinkKind, (name: string) => string>> = {
  instagram: (name) => `https://www.instagram.com/${name}`,
  facebook: (name) => `https://www.facebook.com/${name}`,
  youtube: (name) => `https://www.youtube.com/@${name}`,
}

/** O endereço inteiro, do jeito que a pessoa escreveu: link, "exemplo.org" ou "@nome". Vazio quando não dá para saber. */
export function linkFrom(kind: LinkKind, text: string): string {
  const value = text.trim()
  if (kind === 'phone' || kind === 'whatsapp') return value.replace(/\D/g, '').length >= 6 ? value : ''
  if (/^https?:\/\/\S+$/i.test(value)) return value
  if (!value || /\s/.test(value)) return ''
  const profile = PROFILES[kind]
  const isAddress = /^[^@/]+\.[a-z]{2,}(\/|$)/i.test(value) && (!profile || /\/|\.(com|be)$/i.test(value))
  if (isAddress) return `https://${value}`
  const name = value.replace(/^@/, '')
  return profile && /^[\p{L}\d._-]+$/u.test(name) ? profile(name) : ''
}
