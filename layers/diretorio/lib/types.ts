/**
 * Formas dos dados do diretório mundial, como saem de `public.directory_country`
 * (supabase/migrations/directory_api.sql).
 */

export type Lang = 'pt' | 'en'
export type Names = Record<Lang, string>

export type Tradition = 'anglo-catholic' | 'reformed' | 'evangelical' | 'charismatic' | 'broad'
export type Worship = 'solemn' | 'liturgical' | 'contemporary'
export type Emphasis = 'eucharist' | 'bible' | 'spirit' | 'service'
export type Ordination = 'all' | 'priests' | 'deacons' | 'men' | 'varies'
export type Marriage = 'inclusive' | 'blessings' | 'man-woman' | 'two-teachings' | 'discerning' | 'varies'

/** Dois graus: o que é principal e o que aparece em parte. */
export type Degrees<T extends string> = [T[], T[]]

export interface Answer<V> {
  value?: V
  status: string
  sources?: string[]
  note?: string
}

export interface Answers {
  tradition?: Answer<Degrees<Tradition>>
  worship?: Answer<Degrees<Worship>>
  emphasis?: Answer<Degrees<Emphasis>>
  ordination?: Answer<Ordination>
  marriage?: Answer<Marriage>
}

export type Topic = keyof Answers

export interface Service {
  /** 0 = domingo. */
  day: number
  /** `HH:MM`, no fuso do país. */
  time: string
  label?: string
  /** Semanas do mês (1 a 5); ausente = toda semana. */
  weeks?: number[]
  /**
   * `office` = repete em dias úteis e pode ser da secretaria; `activity` = estudo, célula;
   * `note` = só um recado em `label`, sem dia nem hora. Ausente = culto.
   */
  kind?: 'office' | 'activity' | 'note'
}

export interface ChurchLinks {
  website?: string
  instagram?: string
  youtube?: string
  spotify?: string
}

export interface Church {
  id?: string
  number: number
  slug: string
  name: string
  city?: string
  region?: string
  address?: string
  postalCode?: string
  lat: number
  lng: number
  /** O ponto no mapa é o centro da localidade, não o endereço. */
  approximate?: boolean
  description?: string
  clergy?: string[]
  links?: ChurchLinks
  languages?: string[]
  closed?: boolean
  organization: string
  diocese?: string
  checkedAt?: string
  /** Existe em `public.churches`, e por isso tem `id` lá. */
  fromSite?: boolean
  services?: Service[]
}

export interface Diocese {
  slug: string
  organization: string
  names: Names
  city?: string
  lat?: number
  lng?: number
  website?: string
  region?: string
  regions?: string[]
  answers?: Answers
  profile?: Names
  /** Sem território fixo: dioceses de afinidade, militares etc. */
  anywhere?: boolean
  flyingBishop?: string
}

export interface Organization {
  slug: string
  acronym?: string
  names: Names
  short?: Names
  family?: 'communion' | 'gafcon' | 'continuing'
  website?: string
  finder?: string
  descriptions?: Names
  differences?: Names
  answers: Answers
  books?: string[]
  /** Tem livro próprio, que o Ordo ainda não traz. */
  ownBook?: boolean
  network?: boolean
  independent?: boolean
}

export interface PrayerBook {
  code: string
  names: Names
  year?: number
  language: string
  morning?: string[] | true
  evening?: string[] | true
  compline?: string[] | true
  unison?: boolean
}

export interface Region {
  code: string
  names: Names
}

export interface Country {
  code: string
  slug: string
  slugEn: string
  names: Names
  short?: Names
  /** "no Brasil", "in Brazil". */
  in?: Names
  /** 3 = igrejas, 2 = dioceses, 1 = só a província. */
  coverage: 1 | 2 | 3
  timezone?: string
  cities?: string[]
  examples?: Record<Lang, string[]>
  miles?: boolean
  britain?: boolean
  books?: string[]
}

export interface CountryPayload {
  country: Country
  regions: Region[]
  organizations: Organization[]
  dioceses: Diocese[]
  churches: Church[]
  books: PrayerBook[]
}

export interface CountrySummary {
  code: string
  slug: string
  slugEn: string
  names: Names
  coverage: 1 | 2 | 3
  churches?: number
  dioceses?: number
}

/** [nome, código do estado, latitude, longitude], como nos arquivos de `public/diretorio/cidades`. */
export type CityRow = [string, string, number, number]

export interface City {
  name: string
  region: string
  lat: number
  lng: number
  /** Nome normalizado, para comparar com o que foi digitado. */
  key: string
  /** Igrejas do diretório nesta cidade. */
  churches: number
  /** Lugar que veio de um CEP, não de uma cidade. */
  postalCode?: boolean
}
