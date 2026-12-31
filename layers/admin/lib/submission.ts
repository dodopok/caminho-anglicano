import { normalize } from '../../diretorio/lib/normalize'
import type { CountrySummary } from '../../diretorio/lib/types'
import { writtenLanguage } from '../../diretorio/lib/translate'
import { changesOf, emptyForm, revert, type Change, type ChurchForm, type Names } from './form'
import { parseLanguages } from './languages'
import { kindFrom } from './links'
import { splitAddress } from './place'
import { parseServices, sortServices } from './services'
import type { PanelCountry, Submission } from './types'

/** O país de um cadastro: o formulário novo o escreve na descrição e no fim do endereço; o antigo era só do Brasil. */
export function countryOf(submission: Submission, countries: CountrySummary[]): string {
  const said = submission.description?.match(/^País: (.+?)\.(?:\s|$)/)?.[1] ?? submission.address.split(',').at(-1) ?? ''
  const key = normalize(said)
  return countries.find((country) => normalize(country.names.pt) === key || normalize(country.names.en) === key)?.code ?? 'BR'
}

/** As frases que o próprio formulário escreve não são a descrição da igreja. */
const OWN_WORDS = /(País|Idioma do culto|Quem cadastrou): [^.]*\.\s*|Cadastro feito na versão em (?:inglês|espanhol)\.\s*/g

const web = (value?: string | null) => {
  const text = value?.trim() ?? ''
  return text && !/^https?:/i.test(text) ? `https://${text.replace(/^@/, 'www.instagram.com/')}` : text
}

/** O cadastro como ficha, pronto para conferir. O ponto no mapa vem depois, da busca pelo endereço. */
export function formFromSubmission(submission: Submission, country: PanelCountry): ChurchForm {
  const form = emptyForm()
  const names = [country.country.names.pt, country.country.names.en].map(normalize)
  let parts = submission.address.replace(/^Cidade: /, '').split(',').map((part) => part.trim()).filter(Boolean)
  if (names.includes(normalize(parts.at(-1)))) parts = parts.slice(0, -1)

  const postalCode = submission.address.match(/\b\d{5}-?\d{3}\b/)?.[0]
  if (country.country.code === 'BR' && postalCode) {
    form.postalCode = postalCode.replace(/^(\d{5})-?/, '$1-')
    parts = parts.map((part) => part.replace(postalCode, '').replace(/\bCEP:?\s*/i, '').replace(/^[\s-]+|[\s-]+$/g, '')).filter(Boolean)
  }
  // "Belo Horizonte - MG", "Recife/PE" ou "Austin TX" no fim.
  const last = parts.at(-1) ?? ''
  const region = country.regions.find((entry) => new RegExp(`(^|[\\s/-])${entry.code}$`).test(last) || normalize(entry.names.pt) === normalize(last))
  if (region) {
    form.region = region.code
    const rest = last === region.code || normalize(region.names.pt) === normalize(last) ? '' : last.replace(new RegExp(`[\\s/-]*${region.code}$`), '').trim()
    parts = [...parts.slice(0, -1), ...(rest ? [rest] : [])]
  }
  const city = parts.pop() ?? ''
  // "Centro - Belo Horizonte": o que vem antes do traço ainda é endereço.
  const pieces = city.split(/\s[-–]\s/)
  form.city = pieces.pop() ?? ''
  form.address = [...parts, ...pieces].join(', ')

  // Quem escreveu o endereço inteiro na linha da rua repetiu a cidade: "38 Grand Ave., Swanton, VT 05488, Swanton, VT".
  const split = splitAddress(form.address, country.regions, form.city)
  if (split.region || split.city || split.postalCode) {
    form.address = split.address
    form.postalCode ||= split.postalCode ?? ''
    form.region ||= split.region ?? ''
    form.city ||= split.city ?? ''
  }

  form.name = submission.name.trim()
  const said = normalize(submission.jurisdiction)
  form.organization = country.organizations.find((organization) =>
    [organization.slug, organization.acronym, organization.names.pt, organization.names.en, organization.short?.pt].some((name) => name && normalize(name) === said)
    || (organization.acronym && new RegExp(`\\b${organization.acronym}\\b`, 'i').test(submission.jurisdiction)))?.slug ?? ''
  form.services = parseServices(submission.schedules ?? '')
  form.clergy = (submission.pastors ?? '').split(/\n|[,;]/).map((name) => name.trim()).filter(Boolean)
  form.description = (submission.description ?? '').replace(OWN_WORDS, '').trim()
  Object.assign(form.links, { website: web(submission.website), instagram: web(submission.instagram), youtube: web(submission.youtube), spotify: web(submission.spotify) })
  // A rede posta no lugar do site vai para o campo dela.
  const network = kindFrom('', form.links.website)
  if (network && network !== 'whatsapp' && !form.links[network]) Object.assign(form.links, { website: '', [network]: form.links.website })
  // O idioma do próprio país não diz nada de novo.
  const { codes } = parseLanguages(submission.description?.match(/Idioma do culto: ([^.]*)\./)?.[1] ?? '')
  if (codes.some((code) => code !== writtenLanguage(country.country.code))) form.languages = codes
  return form
}

/* ---------- cadastro de igreja que já está no site ---------- */

/** O mesmo dado escrito de outro jeito: "38 Grand Ave., " e "38 Grand Ave", com ou sem "www". */
function sameValue({ key, before, after }: Change): boolean {
  if (key.startsWith('links.')) {
    const bare = (url: string) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '')
    return bare(before) === bare(after)
  }
  if (key === 'address') {
    const [a, b] = [normalize(before).split(' '), normalize(after).split(' ')]
    // Mesmo número e mesma rua: "Ave" ou "Avenue" não é outra coisa.
    return a.join() === b.join() || (/\d/.test(before) && a.filter((word) => b.includes(word)).length >= 2 && (before.match(/\d+/)?.[0] === after.match(/\d+/)?.[0]))
  }
  return normalize(before) === normalize(after)
}

export interface Completion {
  /** A ficha com o que faltava nela, e com o que quem administra escolheu trocar. */
  form: ChurchForm
  /** O que o cadastro diz diferente da ficha. */
  differs: Change[]
}

/**
 * Junta o cadastro à ficha que já existe: o que faltava entra sozinho, horário novo soma, e o
 * que contradiz a ficha espera uma escolha (`taken`), porque ela costuma ter sido conferida.
 */
export function complete(from: ChurchForm, sent: ChurchForm, taken: ReadonlySet<string> = new Set(), names?: Names): Completion {
  const form = structuredClone(from)
  const missing = sent.services.filter((service) => !from.services.some((other) => other.day === service.day && other.time === service.time))
  form.services = sortServices([...from.services, ...structuredClone(missing)])
  const differs: Change[] = []
  for (const change of changesOf(from, sent, names)) {
    if (!change.after || ['services', 'point', 'closed', 'unchecked'].includes(change.key)) continue
    if (change.before && sameValue(change)) continue
    if (change.before) differs.push(change)
    if (!change.before || taken.has(change.key)) revert(form, sent, change.key)
  }
  return { form, differs }
}

/** Quem cadastrou, segundo o formulário novo: "Faço parte da igreja". */
export const roleOf = (submission: Submission) => submission.description?.match(/Quem cadastrou: ([^.]+)\./)?.[1] ?? ''
