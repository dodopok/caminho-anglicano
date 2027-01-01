/**
 * Formas dos dados do diretório mundial, como saem de `public.directory_country`
 * (supabase/migrations/directory_api.sql).
 */

export type Lang = 'pt' | 'en'
export type Names = Record<Lang, string>

export type Tradition = 'anglo-catholic' | 'reformed' | 'evangelical' | 'charismatic' | 'broad'
/** Do mais solene ao mais informal: a ordem é uma escala, e o vizinho combina em parte. */
export const WORSHIP_SCALE = ['solemn', 'traditional', 'blended', 'informal'] as const
export type Worship = (typeof WORSHIP_SCALE)[number]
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
  /** De quem é a resposta. Só o site preenche, em `answersOf`; ausente = de quem está sendo mostrado. */
  level?: 'church' | 'diocese' | 'organization'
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
  /** Código do idioma, quando não é o do país. */
  language?: string
  /** Semanas do mês (1 a 5, ou -1 para a última); ausente = toda semana. */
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
  facebook?: string
  youtube?: string
  spotify?: string
  bluesky?: string
  /** Com código do país, como a igreja publica: "+55 11 3667-8161". */
  phone?: string
  whatsapp?: string
}

/** O que a igreja tem. Ausente = não sabemos, que não é o mesmo que não ter. */
export const NEED_FEATURES = ['children', 'access', 'online'] as const
export type Feature = (typeof NEED_FEATURES)[number]
export type Features = Partial<Record<Feature, boolean>>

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
  /** Não sabemos o ponto no mapa: `lat` e `lng` são da cidade ou do departamento, e nem o mapa nem a distância os usam. */
  unplaced?: boolean
  /** O povoado ou o bairro, quando a fonte não diz a rua. */
  area?: string
  /** Ano da página de onde vieram os dados, quando ela é antiga. */
  listedIn?: number
  description?: string
  clergy?: string[]
  links?: ChurchLinks
  /** Livros de oração que a própria igreja diz usar. */
  books?: string[]
  /** O livro do culto principal, quando a página da igreja diz qual é e os horários não bastam para saber (`lib/main-service.ts`). */
  mainBook?: string
  /** Idiomas do culto, quando a igreja diz quais são. */
  languages?: string[]
  features?: Features
  /** O que a própria igreja afirma; no resto vale a diocese e a jurisdição. */
  answers?: Answers
  closed?: boolean
  /** Veio de uma base pública e ninguém conferiu com a igreja ainda. */
  unchecked?: boolean
  organization: string
  /** Slug da diocese. */
  diocese?: string
  checkedAt?: string
  /** Páginas de onde vieram os dados. */
  sources?: string[]
  /** Qual delas trouxe cada parte da ficha. */
  origins?: Partial<Record<'place' | 'contact' | 'services' | 'clergy' | 'books' | 'features' | 'languages', string>>
  /** Existe em `public.churches`, e por isso tem `id` lá. */
  fromSite?: boolean
  services?: Service[]
}

export interface Diocese {
  slug: string
  organization: string
  names: Names
  /** Só quando há mais de um: a de Singapura tem igrejas também na Indonésia. O da sede vem primeiro. */
  countries?: string[]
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
  /** Não é uma jurisdição: reúne as igrejas de que ainda não sabemos qual é. */
  unconfirmed?: boolean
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
  /** País com igrejas demais para vir tudo: falta o que só a ficha mostra (`lib/brief.ts`). */
  brief?: boolean
}

export interface CountrySummary {
  code: string
  slug: string
  slugEn: string
  names: Names
  coverage: 1 | 2 | 3
  churches?: number
  dioceses?: number
  /** Só nos países grandes: muda quando qualquer dado do país muda. */
  version?: string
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
  /** Outros nomes do lugar, também normalizados. */
  aliases?: string[]
  /** Igrejas do diretório nesta cidade. */
  churches: number
  /** Lugar que veio de um CEP, não de uma cidade. */
  postalCode?: boolean
}
