import { cleanServices } from '../../diretorio/lib/clean'
import { NEED_FEATURES, type Church, type Features, type Service, type Topic } from '../../diretorio/lib/types'
import { answerText, FEATURES, LINKS, POSITIONS, type LinkKind } from './labels'
import { serviceText, sortServices } from './services'
import type { AnswersPatch, PanelCountry, Patch } from './types'

/** A ficha aberta para editar: tudo preenchido, vazio = "não temos". */
export interface ChurchForm {
  name: string
  organization: string
  diocese: string
  address: string
  area: string
  city: string
  region: string
  postalCode: string
  lat: number | null
  lng: number | null
  approximate: boolean
  unplaced: boolean
  services: Service[]
  links: Record<LinkKind, string>
  clergy: string[]
  description: string
  languages: string[]
  books: string[]
  features: Features
  answers: Partial<Record<Topic, string[][] | string>>
  closed: boolean
  unchecked: boolean
}

export type Section = 'identity' | 'services' | 'place' | 'contact' | 'clergy' | 'positions' | 'more' | 'status'
export const SECTIONS: Record<Section, { label: string, keys: string[] }> = {
  services: { label: 'Horários', keys: ['services'] },
  place: { label: 'Endereço e mapa', keys: ['address', 'area', 'city', 'region', 'postalCode', 'point'] },
  contact: { label: 'Contato e redes', keys: Object.keys(LINKS).map((kind) => `links.${kind}`) },
  clergy: { label: 'Clero', keys: ['clergy'] },
  identity: { label: 'Nome e jurisdição', keys: ['name', 'organization', 'diocese'] },
  positions: { label: 'Como ela é', keys: POSITIONS.map(({ id }) => `answers.${id}`) },
  more: { label: 'Livro, idiomas e estrutura', keys: ['books', 'languages', 'features', 'description'] },
  status: { label: 'Situação', keys: ['closed', 'unchecked'] },
}

export const emptyForm = (): ChurchForm => formOf({} as Church)

export function formOf(church: Partial<Church>): ChurchForm {
  const answers: ChurchForm['answers'] = {}
  for (const { id } of POSITIONS) {
    const value = church.answers?.[id]?.value
    if (value) answers[id] = value as string[][] | string
  }
  return structuredClone({
    name: church.name ?? '',
    organization: church.organization ?? '',
    diocese: church.diocese ?? '',
    address: church.address ?? '',
    area: church.area ?? '',
    city: church.city ?? '',
    region: church.region ?? '',
    postalCode: church.postalCode ?? '',
    lat: church.lat ?? null,
    lng: church.lng ?? null,
    approximate: Boolean(church.approximate),
    unplaced: Boolean(church.unplaced),
    services: sortServices(cleanServices(church.services)),
    links: Object.fromEntries(Object.keys(LINKS).map((kind) => [kind, church.links?.[kind as LinkKind] ?? ''])) as ChurchForm['links'],
    clergy: church.clergy ?? [],
    description: church.description ?? '',
    languages: church.languages ?? [],
    books: church.books ?? [],
    features: church.features ?? {},
    answers,
    closed: Boolean(church.closed),
    unchecked: Boolean(church.unchecked),
  })
}

/** Uma linha do antes e depois. `key` diz o que voltar atrás. */
export interface Change { key: string, label: string, before: string, after: string }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const clean = (text: string) => text.trim()
const filled = (list: string[]) => list.map(clean).filter(Boolean)
const featureText = (features: Features) =>
  NEED_FEATURES.filter((id) => features[id] !== undefined).map((id) => (features[id] ? FEATURES[id] : `Sem ${FEATURES[id].toLowerCase()}`)).join(', ')
const point = (form: ChurchForm) => (form.unplaced || form.lat === null || form.lng === null ? '' : `${form.lat.toFixed(5)}, ${form.lng.toFixed(5)}${form.approximate ? ' (só a região)' : ''}`)

const languages = new Intl.DisplayNames(['pt-BR'], { type: 'language' })
export function languageLabel(code: string): string {
  try {
    return languages.of(code) ?? code
  }
  catch {
    return code
  }
}

const LANGUAGES = ['pt', 'en', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ar', 'cy', 'ga', 'gd', 'mi', 'af', 'zu', 'xh', 'st', 'sw', 'ig', 'yo', 'ht', 'fa', 'ur', 'hi', 'ta', 'ml', 'vi', 'tl', 'ru', 'uk', 'ro', 'pl', 'nl', 'la', 'he', 'gn', 'qu', 'ase', 'bfi']
export const LANGUAGE_LABEL_OPTIONS = LANGUAGES.map((value) => ({ value, label: languageLabel(value) })).sort((a, b) => a.label.localeCompare(b.label))

/** Nomes de jurisdição, diocese, estado e livro, para mostrar no lugar dos códigos. */
export interface Names {
  organization: (slug: string) => string
  diocese: (slug: string) => string
  region: (code: string) => string
  book: (code: string) => string
}
export const bareNames: Names = { organization: (slug) => slug.toUpperCase(), diocese: (slug) => slug, region: (code) => code, book: (code) => code }
export function namesOf(country: PanelCountry | null): Names {
  if (!country) return bareNames
  const find = <T>(list: T[], test: (entry: T) => boolean) => list.find(test)
  return {
    organization: (slug) => find(country.organizations, (entry) => entry.slug === slug)?.names.pt ?? slug,
    diocese: (slug) => find(country.dioceses, (entry) => entry.slug === slug)?.names.pt ?? slug,
    region: (code) => find(country.regions, (entry) => entry.code === code)?.names.pt ?? code,
    book: (code) => find(country.books, (entry) => entry.code === code)?.names.pt ?? code,
  }
}

const TEXTS = ['name', 'address', 'area', 'city', 'postalCode', 'description'] as const
const TEXT_LABELS: Record<(typeof TEXTS)[number], string> = { name: 'Nome', address: 'Endereço', area: 'Bairro ou povoado', city: 'Cidade', postalCode: 'CEP', description: 'Sobre a igreja' }

/** O que mudou entre a ficha de antes e a de agora, em palavras. */
export function changesOf(from: ChurchForm, to: ChurchForm, names: Names = bareNames): Change[] {
  const changes: Change[] = []
  const add = (key: string, label: string, before: string, after: string) => changes.push({ key, label, before, after })
  for (const key of TEXTS) if (clean(from[key]) !== clean(to[key])) add(key, TEXT_LABELS[key], clean(from[key]), clean(to[key]))
  if (from.organization !== to.organization) add('organization', 'Jurisdição', from.organization && names.organization(from.organization), to.organization && names.organization(to.organization))
  if (from.diocese !== to.diocese) add('diocese', 'Diocese', from.diocese && names.diocese(from.diocese), to.diocese && names.diocese(to.diocese))
  if (from.region !== to.region) add('region', 'Estado ou região', from.region && names.region(from.region), to.region && names.region(to.region))
  if (point(from) !== point(to)) add('point', 'Ponto no mapa', point(from), point(to))
  if (!same(from.services, sortServices(to.services))) add('services', 'Horários', from.services.map(serviceText).join('\n'), sortServices(to.services).map(serviceText).join('\n'))
  for (const [kind, { label }] of Object.entries(LINKS)) {
    const [before, after] = [clean(from.links[kind as LinkKind]), clean(to.links[kind as LinkKind])]
    if (before !== after) add(`links.${kind}`, label, before, after)
  }
  if (!same(from.clergy, filled(to.clergy))) add('clergy', 'Clero', from.clergy.join('\n'), filled(to.clergy).join('\n'))
  if (!same(from.languages, to.languages)) add('languages', 'Idiomas do culto', from.languages.map(languageLabel).join(', '), to.languages.map(languageLabel).join(', '))
  if (!same(from.books, to.books)) add('books', 'Livro de oração', from.books.map(names.book).join(', '), to.books.map(names.book).join(', '))
  if (featureText(from.features) !== featureText(to.features)) add('features', 'O que a igreja tem', featureText(from.features), featureText(to.features))
  for (const { id, label } of POSITIONS) if (!same(from.answers[id], to.answers[id])) add(`answers.${id}`, label, answerText(id, from.answers[id]), answerText(id, to.answers[id]))
  if (from.closed !== to.closed) add('closed', 'Situação', from.closed ? 'Fechada' : 'Aberta', to.closed ? 'Fechada' : 'Aberta')
  if (from.unchecked !== to.unchecked) add('unchecked', 'Conferência', 'Ninguém conferiu com a igreja', 'Conferida com a igreja')
  return changes
}

/** Volta uma das mudanças ao que era. */
export function revert(form: ChurchForm, from: ChurchForm, key: string) {
  const [group, id] = key.split('.') as [string, string?]
  const before = structuredClone(from)
  if (key === 'point') Object.assign(form, { lat: before.lat, lng: before.lng, approximate: before.approximate, unplaced: before.unplaced })
  else if (group === 'links') form.links[id as LinkKind] = before.links[id as LinkKind]
  else if (group === 'answers') {
    const { [id as Topic]: _, ...others } = form.answers
    form.answers = before.answers[id as Topic] ? { ...others, [id!]: before.answers[id as Topic] } : others
  }
  else Object.assign(form, { [key]: before[key as keyof ChurchForm] })
}

/** De onde veio a correção, para a ficha citar: a parte de cada chave em `Church.origins`. */
const ORIGINS: Record<string, keyof NonNullable<Church['origins']>> = {
  address: 'place', area: 'place', city: 'place', region: 'place', postalCode: 'place', point: 'place', services: 'services', clergy: 'clergy', books: 'books', features: 'features', languages: 'languages',
}

/** As mudanças no formato que o banco guarda. */
export function patchOf(from: ChurchForm, to: ChurchForm, { source, today }: { source?: string, today: string }): { patch: Patch, answers: AnswersPatch } {
  const patch: Record<string, unknown> = {}
  const answers: Record<string, unknown> = {}
  const links: Record<string, string | null> = {}
  const origins: Record<string, string> = {}
  for (const { key } of changesOf(from, to)) {
    const [group, id] = key.split('.') as [string, string?]
    const origin = ORIGINS[key] ?? (group === 'links' ? 'contact' : undefined)
    if (source && origin) origins[origin] = source
    if (group === 'links') links[id!] = clean(to.links[id as LinkKind]) || null
    else if (group === 'answers') answers[id!] = to.answers[id as Topic] ? { value: to.answers[id as Topic], ...(source && { sources: [source] }) } : null
    else if (key === 'point') Object.assign(patch, { lat: to.lat, lng: to.lng, approximate: to.approximate || null, unplaced: null })
    else if (key === 'services') patch.services = to.services.length ? sortServices(to.services) : null
    else if (key === 'clergy') patch.clergy = filled(to.clergy).length ? filled(to.clergy) : null
    else if (key === 'languages' || key === 'books') patch[key] = to[key].length ? to[key] : null
    else if (key === 'features') patch.features = Object.keys(to.features).length ? to.features : null
    else if (key === 'closed') patch.closed = to.closed
    else if (key === 'unchecked') Object.assign(patch, { unchecked: null, listedIn: null, checkedAt: today })
    else patch[key] = clean(to[key as 'name']) || null
  }
  if (Object.keys(links).length) patch.links = links
  if (Object.keys(origins).length) patch.origins = origins
  return { patch: patch as Patch, answers: answers as AnswersPatch }
}

const withoutNulls = (value: object) => Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined))

/** Uma igreja nova: tudo o que foi preenchido. */
export function newChurchOf(form: ChurchForm, today: string): { data: Patch, answers: AnswersPatch } {
  const { patch, answers } = patchOf(emptyForm(), form, { today })
  return {
    data: { ...withoutNulls(patch), ...(patch.links && { links: withoutNulls(patch.links) }), checkedAt: today } as Patch,
    answers,
  }
}

const isWeb = (value: string) => /^https?:\/\/[^\s.]+\.\S+$/i.test(value)

/** O que ainda impede publicar, pela chave de cada campo. */
export function problemsOf(form: ChurchForm, { isNew = false } = {}): Array<{ key: string, message: string }> {
  const problems: Array<{ key: string, message: string }> = []
  if (clean(form.name).length < 3) problems.push({ key: 'name', message: 'Escreva o nome da igreja.' })
  if (!form.organization) problems.push({ key: 'organization', message: 'Escolha a jurisdição.' })
  if (isNew && (form.lat === null || form.lng === null)) problems.push({ key: 'point', message: 'Marque o ponto no mapa.' })
  if (isNew && !clean(form.city)) problems.push({ key: 'city', message: 'Escreva a cidade.' })
  for (const [kind, { label }] of Object.entries(LINKS)) {
    const value = clean(form.links[kind as LinkKind])
    if (!value) continue
    if (kind === 'phone' || kind === 'whatsapp' ? value.replace(/\D/g, '').length < 6 : !isWeb(value)) {
      problems.push({ key: `links.${kind}`, message: kind === 'phone' || kind === 'whatsapp' ? `${label}: confira o número.` : `${label}: use o endereço inteiro, com https://` })
    }
  }
  if (form.services.some((service) => (service.kind === 'note' ? !service.label?.trim() : !/^\d\d:\d\d$/.test(service.time ?? '')))) problems.push({ key: 'services', message: 'Há um horário sem hora.' })
  return problems
}
