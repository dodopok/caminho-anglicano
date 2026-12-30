import { normalize } from '../../diretorio/lib/normalize'
import { languageLabel, type ChurchForm } from './form'
import { LINKS, POSITIONS, type LinkKind } from './labels'
import { valuesOf } from './notice'
import { parsePoint } from './place'
import { parseWeeks, sortServices } from './services'
import type { PanelCountry, ReportDetails } from './types'
import type { Service, Topic } from '../../diretorio/lib/types'

export interface Suggestion {
  /** A ficha como a pessoa disse que é. Igual à de hoje quando não deu para entender. */
  form: ChurchForm
  /** O que precisa do olho de quem administra antes de publicar. */
  notes: string[]
  /** Endereço da igreja de que esta é repetição. */
  twin?: string
}

const LANGUAGES = ['pt', 'en', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ar', 'cy', 'ga', 'gd', 'mi', 'af', 'zu', 'xh', 'st', 'sw', 'ig', 'yo', 'ht', 'fa', 'ur', 'hi', 'ta', 'ml', 'vi', 'tl', 'ru', 'uk', 'ro', 'pl', 'nl', 'la', 'he', 'gn', 'qu', 'bfi', 'ase']
const splitList = (text: string) => text.split(/\n|[,;]| e (?=(?:Rev|Rva|Pr|Dom|Bisp))/).map((part) => part.trim()).filter(Boolean)
/** "0 10:00 Santa Ceia", como o aviso guarda o culto escolhido. */
const serviceKey = ({ day, time, label }: Service) => [day, time, label].filter((part) => part !== undefined).join(' ')

export const languageCodes = (text: string) => splitList(text.replace(/ e /g, ', ')).map((name) => LANGUAGES.find((code) => normalize(languageLabel(code)) === normalize(name)) ?? name)
export const LANGUAGE_CODES = LANGUAGES

/**
 * Leva para a ficha o que o aviso pede. Só o que veio em campos: o que a pessoa escreveu com
 * as palavras dela fica ao lado, para quem administra ler.
 */
export function suggest(from: ChurchForm, details: ReportDetails | null | undefined, country: PanelCountry | null): Suggestion {
  const form = structuredClone(from)
  const notes: string[] = []
  const suggestion: Suggestion = { form, notes }
  if (!details?.answers) return suggestion
  const first = (id: string) => valuesOf(details, id)[0]?.trim() ?? ''
  const all = (id: string) => valuesOf(details, id).map((value) => value.trim()).filter(Boolean)
  const has = (id: string) => details.answers!.some((answer) => answer.id === id)
  const isCode = (id: string) => (details.answers!.find((answer) => answer.id === id)?.values?.length ?? 0) > 0

  if (details.reason?.id === 'closed') form.closed = true

  // Horários: o culto escolhido sai e entra o certo; sem culto escolhido, é um a mais.
  const time = first('time')
  if (/^\d\d:\d\d$/.test(time)) {
    const chosen = first('service')
    const known = details.reason?.id === 'time-changed' && chosen ? form.services.findIndex((service) => serviceKey(service) === chosen) : -1
    const old = known < 0 ? undefined : form.services[known]
    const weeks = first('every') === 'some' ? parseWeeks(first('weeks')) : []
    if (first('every') === 'some' && !weeks.length) notes.push(`Não entendi em que semanas: “${first('weeks')}”.`)
    const { weeks: _, ...kept } = old ?? ({} as Service)
    const service: Service = { ...kept, day: Number(first('day') || old?.day || 0), time, ...(weeks.length && { weeks }) }
    form.services = sortServices([...form.services.filter((other, index) => index !== known && serviceKey(other) !== serviceKey(service)), service])
    if (chosen && known < 0) notes.push('O horário que a pessoa apontou não está mais na ficha. Confira se sobrou algum antigo.')
  }
  const ended = all('ended')
  if (ended.length) form.services = form.services.filter((service) => !ended.includes(serviceKey(service)))

  if (has('address')) {
    // A página mostra a cidade embaixo do endereço; no aviso as duas vêm juntas.
    const city = [form.city, country?.regions.find((region) => region.code === form.region)?.names.pt, form.region].filter(Boolean).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    form.address = first('address').replace(/\s*\n\s*/g, ', ').replace(city.length ? new RegExp(`[,\\s-]+${city[0]}(?:[\\s,/-]+(?:${city.slice(1).join('|') || city[0]}))?\\s*$`, 'i') : /$^/, '')
    notes.push('Confira o ponto no mapa: o endereço mudou.')
  }
  if (has('place')) {
    const point = parsePoint(first('place'))
    if (point) Object.assign(form, point, { unplaced: false, approximate: false })
    else notes.push(`Onde fica, segundo a pessoa: “${first('place')}”. Marque o ponto no mapa.`)
  }

  const link = (kind: string, value: string) => {
    if (!(kind in LINKS)) return false
    form.links[kind as LinkKind] = value && kind !== 'phone' && kind !== 'whatsapp' && !/^https?:/i.test(value) ? `https://${value.replace(/^@/, 'www.instagram.com/')}` : value
    return true
  }
  if (first('broken')) {
    link(first('broken'), first('right'))
    if (!first('right')) notes.push('A pessoa não disse o endereço certo. Publicar assim tira o que está quebrado.')
  }
  if (first('contact') && !link(first('kind'), first('contact'))) notes.push(`Contato que falta: ${first('kind') === 'email' ? 'e-mail ' : ''}${first('contact')}.`)
  if (has('clergy')) form.clergy = splitList(first('clergy'))
  if (has('name')) form.name = first('name')

  if (isCode('organization') && first('organization')) {
    form.organization = first('organization')
    if (form.organization !== from.organization) form.diocese = ''
  }
  if (first('diocese')) {
    const typed = normalize(first('diocese'))
    const found = country?.dioceses.filter((diocese) => diocese.organization === form.organization && Object.values(diocese.names).some((name) => normalize(name).includes(typed) || typed.includes(normalize(name))))
    if (found?.length === 1) form.diocese = found[0]!.slug
    else notes.push(`Diocese, segundo a pessoa: “${first('diocese')}”. Escolha na lista.`)
  }

  for (const { id, max, options } of POSITIONS) {
    const chosen = all(id).filter((value) => options.some((option) => option.value === value))
    if (chosen.length) form.answers[id as Topic] = max > 1 ? [chosen.slice(0, max), []] : chosen[0]!
  }
  const book = first('book')
  if (book && country?.books.some((entry) => entry.code === book)) form.books = [book]
  if (details.reason?.id === 'no-book') form.books = []
  if (has('languages')) {
    form.languages = languageCodes(first('languages')).filter((code) => LANGUAGES.includes(code))
    if (languageCodes(first('languages')).length !== form.languages.length) notes.push(`Idiomas, segundo a pessoa: “${first('languages')}”.`)
  }
  if (has('features')) form.features = Object.fromEntries(all('features').filter((id) => id !== 'none').map((id) => [id, true]))

  if (details.reason?.id === 'duplicate' && /^[a-z0-9-]+$/.test(first('twin'))) suggestion.twin = first('twin')
  return suggestion
}
