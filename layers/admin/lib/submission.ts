import { normalize } from '../../diretorio/lib/normalize'
import type { CountrySummary } from '../../diretorio/lib/types'
import { emptyForm, type ChurchForm } from './form'
import { parseServices } from './services'
import type { PanelCountry, Submission } from './types'

/** O país de um cadastro: o formulário novo o escreve na descrição e no fim do endereço; o antigo era só do Brasil. */
export function countryOf(submission: Submission, countries: CountrySummary[]): string {
  const said = submission.description?.match(/^País: (.+?)\.(?:\s|$)/)?.[1] ?? submission.address.split(',').at(-1) ?? ''
  const key = normalize(said)
  return countries.find((country) => normalize(country.names.pt) === key || normalize(country.names.en) === key)?.code ?? 'BR'
}

/** As frases que o próprio formulário escreve não são a descrição da igreja. */
const OWN_WORDS = /(País|Idioma do culto|Quem cadastrou): [^.]*\.\s*|Cadastro feito na versão em inglês\.\s*/g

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

  form.name = submission.name.trim()
  const said = normalize(submission.jurisdiction)
  form.organization = country.organizations.find((organization) =>
    [organization.slug, organization.acronym, organization.names.pt, organization.names.en, organization.short?.pt].some((name) => name && normalize(name) === said)
    || (organization.acronym && new RegExp(`\\b${organization.acronym}\\b`, 'i').test(submission.jurisdiction)))?.slug ?? ''
  form.services = parseServices(submission.schedules ?? '')
  form.clergy = (submission.pastors ?? '').split(/\n|[,;]/).map((name) => name.trim()).filter(Boolean)
  form.description = (submission.description ?? '').replace(OWN_WORDS, '').trim()
  Object.assign(form.links, { website: web(submission.website), instagram: web(submission.instagram), youtube: web(submission.youtube), spotify: web(submission.spotify) })
  return form
}

/** Quem cadastrou, segundo o formulário novo: "Faço parte da igreja". */
export const roleOf = (submission: Submission) => submission.description?.match(/Quem cadastrou: ([^.]+)\./)?.[1] ?? ''
