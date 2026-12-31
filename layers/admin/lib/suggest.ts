import { normalize } from '../../diretorio/lib/normalize'
import type { ChurchForm } from './form'
import { LINKS, POSITIONS, type LinkKind } from './labels'
import { parseLanguages } from './languages'
import { kindFrom, linkFrom } from './links'
import { valuesOf } from './notice'
import { isSentence, parsePoint, splitAddress } from './place'
import { parseTimes, parseWeeks, sortServices } from './services'
import type { PanelCountry, ReportDetails } from './types'
import type { Service, Topic } from '../../diretorio/lib/types'

export interface Suggestion {
  /** A ficha como a pessoa disse que é. Igual à de hoje quando não deu para entender. */
  form: ChurchForm
  /** O que precisa do olho de quem administra antes de publicar. */
  notes: string[]
  /** A pessoa respondeu algo que cabe num campo da ficha, mesmo que ela já esteja assim. */
  understood: boolean
  /** Endereço da igreja de que esta é repetição. */
  twin?: string
  /** O endereço é este, mas o ponto do mapa está errado: procurar o ponto. */
  seek?: boolean
}

/** Respostas que têm um campo na ficha. */
const FIELDS = new Set(['time', 'ended', 'address', 'place', 'right', 'contact', 'clergy', 'name', 'organization', 'diocese', 'book', 'languages', 'features', ...POSITIONS.map(({ id }) => id)])

const splitList = (text: string) => text.split(/\n|[,;]| (?:e|and|&) (?=(?:(?:The )?(?:Very |Most |Right )?Rev|Rva|Pr|Dom|Bisp|Bishop|Canon|Fr|Father|Dcn|Deacon|Dr|Mother)\b)/i).map((part) => part.trim()).filter(Boolean)
/** "0 10:00 Santa Ceia", como o aviso guarda o culto escolhido. */
const serviceKey = ({ day, time, label }: Service) => [day, time, label].filter((part) => part !== undefined).join(' ')

/** Palavras que toda diocese tem não ajudam a achar a certa. */
const DIOCESE_WORDS = /\b(anglican|anglicana|episcopal|church|igreja|diocese|missionary|missionaria|of|the|for|da|de|do|das|dos|a|o|rec)\b/g
const dioceseKey = (name: string) => normalize(name).replace(DIOCESE_WORDS, ' ').replace(/\s+/g, ' ').trim()

/** Como a pessoa descreve o domingo com as palavras dela, nas opções do quiz. */
const WORSHIP_WORDS: Array<[RegExp, string]> = [
  [/\b(solemn|solene|vestments?|paramentos|incense|incenso|high church|sung mass|missa cantada|chant|canto gregoriano)\b/, 'solemn'],
  [/\b(traditional|tradicional|hymns?|hinos?|organ|orgao|prayer book|livro de oracao)\b/, 'traditional'],
  [/\b(blended|mistura|liturgico com musica atual|contemporary liturgy)\b/, 'blended'],
  [/\b(informal|casual|praise band|banda|contemporary|louvor)\b/, 'informal'],
]

/**
 * Leva para a ficha o que o aviso pede. Só o que veio em campos: o que a pessoa escreveu com
 * as palavras dela fica ao lado, para quem administra ler.
 */
export function suggest(from: ChurchForm, details: ReportDetails | null | undefined, country: PanelCountry | null): Suggestion {
  const form = structuredClone(from)
  const notes: string[] = []
  const suggestion: Suggestion = { form, notes, understood: false }
  if (!details?.answers) return suggestion
  const first = (id: string) => valuesOf(details, id)[0]?.trim() ?? ''
  const all = (id: string) => valuesOf(details, id).map((value) => value.trim()).filter(Boolean)
  const has = (id: string) => details.answers!.some((answer) => answer.id === id)
  const isCode = (id: string) => (details.answers!.find((answer) => answer.id === id)?.values?.length ?? 0) > 0

  if (details.reason?.id === 'closed') form.closed = true
  const quote = (id: string, about: string) => {
    if (first(id)) notes.push(`${about}, segundo a pessoa: “${first(id)}”.`)
  }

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
    // Dois avisos do mesmo horário não criam dois cultos.
    const there = known < 0 && form.services.some((other) => other.day === service.day && other.time === service.time)
    if (!there) form.services = sortServices([...form.services.filter((other, index) => index !== known && serviceKey(other) !== serviceKey(service)), service])
    if (chosen && known < 0 && !there) notes.push('O horário que a pessoa apontou não está mais na ficha. Confira se sobrou algum antigo.')
  }
  if (has('time') && parseTimes(first('comment')).some((other) => !form.services.some((service) => service.time === other))) notes.push(`O comentário fala de outro horário: “${first('comment')}”.`)
  const ended = all('ended')
  if (ended.length) form.services = form.services.filter((service) => !ended.includes(serviceKey(service)))

  const setAddress = (text: string) => {
    const { address, city, region, postalCode } = splitAddress(text, country?.regions ?? [], form.city)
    // O mesmo endereço escrito de outro jeito não é uma correção.
    Object.assign(form, { ...(normalize(address) !== normalize(form.address) && { address }), ...(city && { city }), ...(region && { region }), ...(postalCode && { postalCode }) })
  }
  if (first('address')) {
    if (isSentence(first('address'))) quote('address', 'Endereço')
    else setAddress(first('address'))
  }
  if (first('place')) {
    const text = first('place')
    const point = parsePoint(text)
    if (point) Object.assign(form, point, { unplaced: false, approximate: false })
    else if (/https?:/i.test(text)) notes.push(`A pessoa mandou um link do lugar: ${text}. Abra e marque o ponto no mapa.`)
    else if (/\d/.test(text) && !isSentence(text)) {
      setAddress(text)
      suggestion.seek = true
    }
    else notes.push(`Onde fica, segundo a pessoa: “${text}”. Marque o ponto no mapa.`)
  }

  const link = (kind: string, value: string) => {
    if (!(kind in LINKS)) return false
    const address = value && linkFrom(kind as LinkKind, value)
    if (value && !address) return false
    form.links[kind as LinkKind] = address
    return true
  }
  if (first('broken')) {
    if (!link(first('broken'), first('right'))) notes.push(`Link certo, segundo a pessoa: “${first('right')}”.`)
    quote('broken-other', 'Link que não abre')
    if (!first('right')) notes.push('A pessoa não disse o endereço certo. Publicar assim tira o que está quebrado.')
  }
  const contact = first('contact')
  const isEmail = /^\S+@\S+\.\S+$/.test(contact)
  if (contact && first('kind') === 'clergy' && !isEmail && !/\d{4}|https?:/.test(contact)) form.clergy = [...form.clergy, ...splitList(contact).filter((name) => !form.clergy.includes(name))]
  else if (contact && isEmail) notes.push(`E-mail${first('kind') === 'clergy' ? ' do clero' : ''}: ${contact}. A ficha não mostra e-mail, então não há onde publicar.`)
  else if (contact && !link(first('kind') in LINKS ? first('kind') : kindFrom(first('kind-other'), contact) ?? '', contact)) notes.push(`Contato que falta: ${first('kind-other') ? `${first('kind-other')}, ` : ''}${contact}.`)
  if (has('clergy')) form.clergy = splitList(first('clergy'))
  if (has('name')) form.name = first('name')

  if (isCode('organization') && first('organization')) {
    form.organization = first('organization')
    if (form.organization !== from.organization) form.diocese = ''
  }
  quote('organization-other', 'Jurisdição')
  if (first('diocese')) {
    const typed = dioceseKey(first('diocese'))
    const found = country?.dioceses.filter((diocese) => diocese.organization === form.organization && Object.values(diocese.names).some((name) => dioceseKey(name) === typed))
    if (found?.length === 1) form.diocese = found[0]!.slug
    else notes.push(`Diocese, segundo a pessoa: “${first('diocese')}”. Escolha na lista.`)
  }

  for (const { id, max, options } of POSITIONS) {
    const chosen = all(id).filter((value) => options.some((option) => option.value === value))
    if (chosen.length) form.answers[id as Topic] = max > 1 ? [chosen.slice(0, max), []] : chosen[0]!
    else if (id === 'worship' && first('worship-other')) {
      const said = WORSHIP_WORDS.filter(([pattern]) => pattern.test(normalize(first('worship-other')))).map(([, value]) => value)
      if (said.length) {
        form.answers.worship = [said.slice(0, max), []]
        notes.push('A resposta sobre o domingo veio com as palavras da pessoa. Confira se marquei as opções certas.')
        continue
      }
    }
    quote(`${id}-other`, POSITIONS.find((entry) => entry.id === id)!.label)
  }
  const book = first('book')
  if (book && country?.books.some((entry) => entry.code === book)) form.books = [book]
  quote('book-other', 'Livro de oração')
  if (details.reason?.id === 'no-book') form.books = []
  if (has('languages') || has('languages-other')) {
    const read = [...all('languages'), ...all('languages-other')].map(parseLanguages)
    const codes = [...new Set(read.flatMap((entry) => entry.codes))]
    if (codes.length) form.languages = codes
    const rest = read.map((entry) => entry.rest).filter(Boolean)
    if (rest.length || !codes.length) notes.push(`Idiomas, segundo a pessoa: “${[...all('languages'), ...all('languages-other')].join(', ')}”. Confira na lista.`)
  }
  if (has('features')) form.features = Object.fromEntries(all('features').filter((id) => id !== 'none').map((id) => [id, true]))

  if (details.reason?.id === 'duplicate' && /^[a-z0-9-]+$/.test(first('twin'))) suggestion.twin = first('twin')
  else quote('twin-other', 'Repetida com')
  suggestion.understood = details.reason?.id === 'closed' || details.reason?.id === 'no-book' || details.answers.some(({ id }) => FIELDS.has(id))
  return suggestion
}
