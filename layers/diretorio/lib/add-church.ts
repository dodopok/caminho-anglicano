import { LANGUAGES } from './languages'
import type { Text } from './text'
import type { Lang } from './types'

/** Rascunho do cadastro, guardado no aparelho sem o e-mail. */
export interface ChurchDraft {
  country: string
  /** `slug` da jurisdição, `other`, `unknown` ou vazio. */
  organization: string
  /** Nome escrito pela pessoa quando `organization` é `other`. */
  otherOrganization: string
  name: string
  city: string
  address: string
  /** [dia, `HH:MM`]; 0 = domingo. */
  services: Array<[number, string]>
  /** Posição em `t.add.languages`. */
  language: number
  website: string
  /** Posição em `t.add.roles`. */
  role: number
}

export const newDraft = (country: string, lang: Lang): ChurchDraft => ({
  country,
  organization: '',
  otherOrganization: '',
  name: '',
  city: '',
  address: '',
  services: [],
  language: LANGUAGES.indexOf(lang),
  website: '',
  role: 0,
})

export const withService = (services: ChurchDraft['services'], day: number, time: string): ChurchDraft['services'] =>
  services.some((service) => service[0] === day && service[1] === time)
    ? services
    : [...services, [day, time] as [number, string]].sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))

export const validEmail = (email: string) => /^\S+@\S+\.\S{2,}$/.test(email.trim())

const LINKS = [
  ['instagram', /instagram\.com/i],
  ['youtube', /youtu\.?be/i],
  ['spotify', /spotify\.com/i],
] as const

/**
 * Corpo de `POST /api/submissions/church`, o mesmo cadastro que o painel já recebe. País,
 * idioma e quem escreveu não têm campo lá: vão no endereço e na descrição, em português
 * (`pt`, de `loadText`).
 */
export function churchBody(draft: ChurchDraft, email: string, names: { country: string; organization?: string }, lang: Lang, { add, days }: Text) {
  const link = draft.website.trim()
  const network = LINKS.find(([, pattern]) => pattern.test(link))?.[0] ?? 'website'
  const place = `${draft.city.trim()}, ${names.country}`
  const other = [add.other, draft.otherOrganization.trim()].filter(Boolean).join(': ')
  return {
    name: draft.name.trim(),
    address: draft.address.trim() ? `${draft.address.trim()}, ${place}` : `Cidade: ${place}`,
    jurisdiction: names.organization ?? (draft.organization === 'other' ? other : 'Não sei'),
    responsibleEmail: email.trim(),
    schedules: draft.services.map(([day, time]) => `${days.long[day]}, ${time}`).join('\n') || null,
    description: [
      `País: ${names.country}.`,
      `Idioma do culto: ${add.languages[draft.language]}.`,
      `Quem cadastrou: ${add.roles[draft.role]}.`,
      { pt: '', en: 'Cadastro feito na versão em inglês.', es: 'Cadastro feito na versão em espanhol.' }[lang],
    ]
      .filter(Boolean)
      .join(' '),
    ...(link ? { [network]: link } : {}),
  }
}
