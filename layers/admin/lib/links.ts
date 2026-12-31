import { LINKS, type LinkKind } from './labels'

/** Onde fica o perfil de quem escreveu só "@nome". */
const PROFILES: Partial<Record<LinkKind, (name: string) => string>> = {
  instagram: (name) => `https://www.instagram.com/${name}`,
  facebook: (name) => `https://www.facebook.com/${name}`,
  youtube: (name) => `https://www.youtube.com/@${name}`,
  // Quem usa o próprio site como nome no Bluesky escreve "@igreja.org"; sem ponto, é um nome de lá.
  bluesky: (name) => `https://bsky.app/profile/${name.includes('.') ? name : `${name}.bsky.social`}`,
}

/** Redes que o endereço diz sozinho qual é, para quando a pessoa marcou "Outra opção". */
const HOSTS: Array<[LinkKind, RegExp]> = [
  ['instagram', /^instagram\.com\//], ['facebook', /^(facebook|fb)\.com\//], ['youtube', /^(youtube\.com|youtu\.be)\//],
  ['spotify', /^(open\.)?spotify\.com\//], ['bluesky', /^bsky\.app\//], ['whatsapp', /^wa\.me\//],
]

/** A rede de um contato que veio como "Outra opção": pelo nome que a pessoa deu ou pelo endereço. */
export function kindFrom(name: string, text: string): LinkKind | undefined {
  const said = name.trim().toLowerCase()
  const byName = (Object.keys(LINKS) as LinkKind[]).find((kind) => said === kind || said === LINKS[kind].label.toLowerCase())
  const host = text.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^(www|m|web)\./, '')
  return byName ?? HOSTS.find(([, pattern]) => pattern.test(host))?.[0]
}

/** O endereço inteiro, do jeito que a pessoa escreveu: link, "exemplo.org" ou "@nome". Vazio quando não dá para saber. */
export function linkFrom(kind: LinkKind, text: string): string {
  const value = text.trim()
  if (kind === 'phone' || kind === 'whatsapp') return value.replace(/\D/g, '').length >= 6 ? value : ''
  if (/^https?:\/\/\S+$/i.test(value)) return value
  if (!value || /\s/.test(value)) return ''
  const profile = PROFILES[kind]
  const isAddress = kind === 'bluesky' ? /^bsky\.app\//i.test(value) : /^[^@/]+\.[a-z]{2,}(\/|$)/i.test(value) && (!profile || /\/|\.(com|be)$/i.test(value))
  if (isAddress) return `https://${value}`
  const name = value.replace(/^@/, '')
  return profile && /^[\p{L}\d._-]+$/u.test(name) ? profile(name) : ''
}
