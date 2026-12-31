import type { Answers, Church, CountryPayload, Names } from '../../diretorio/lib/types'

/** Formas do que as funções `directory_panel_*` devolvem (supabase/migrations/directory_panel.sql). */

export type InboxKind = 'church' | 'report' | 'message'
export type InboxStatus = 'pending' | 'approved' | 'rejected'
export interface InboxRef { source: 'report' | 'church', id: string }
/** O pedido que uma mudança resolve, e os outros da mesma igreja que ela resolve junto. */
export interface InboxRefs extends InboxRef { also?: InboxRef[] }

/** As colunas de `church_submissions`. */
export interface Submission {
  name: string
  jurisdiction: string
  address: string
  schedules?: string | null
  description?: string | null
  pastors?: string | null
  responsible_email?: string | null
  website?: string | null
  instagram?: string | null
  youtube?: string | null
  spotify?: string | null
}

interface Labelled { id: string, label: string }

/** O aviso como dados: `reportDetails`, em layers/localizador/server/utils/churchReport.ts. */
export interface ReportDetails {
  version: number
  churchId?: string | null
  target?: { kind: 'church' | 'diocese' | 'organization' | 'site', slug: string, country: string, name: string, place?: string } | null
  part?: Labelled | null
  reason?: Labelled | null
  current?: string
  answers?: Array<{ id: string, question: string, answer: string, values?: string[] }>
  message?: string
  lang?: 'pt' | 'en' | 'es'
  contact?: string
  page?: string
}

export interface ReportBody { text: string, details?: ReportDetails | null }

export interface ChurchRef { id: string, slug: string, name: string, country: string }

interface InboxBase {
  id: string
  status: InboxStatus
  at: string
  reviewedAt?: string
  note?: string
  church?: ChurchRef
  /** A mudança que resolveu isto, enquanto não for desfeita. */
  event?: { id: number, kind: EventKind }
}
export type InboxItem =
  | (InboxBase & { source: 'church', kind: 'church', body: Submission })
  | (InboxBase & { source: 'report', kind: 'report' | 'message', body: ReportBody })

export interface InboxPage {
  total: number
  counts: Partial<Record<InboxKind, number>> | null
  items: InboxItem[]
}

export interface PanelHome {
  pending: Record<InboxKind, number> & { oldest: string | null }
  week: { resolved: number, dismissed: number }
  corrected: number
  countries: Array<{ code: string, names: Names, coverage: number, churches: number, timed: number }>
}

export type ChurchStatus = 'open' | 'closed' | 'moved' | 'unknown'
export type FoundChurch = Church & { id: string, country: string, status: ChurchStatus, corrected?: boolean }
export interface SearchPage { total: number, items: FoundChurch[] }

/** Uma correção: a forma de `Church`, só com o que muda; `null` apaga o dado. */
export type Patch = { [K in keyof Church]?: Church[K] | null } & { hidden?: boolean, sameAs?: string }
export type AnswersPatch = { [K in keyof Answers]?: { value: NonNullable<Answers[K]>['value'], sources?: string[], note?: string } | null }

export type EventKind = 'edited' | 'created' | 'hidden' | 'restored' | 'profile' | 'resolved' | 'dismissed'
export interface PanelEvent {
  id: number
  kind: EventKind
  changes: { patch?: Patch, answers?: AnswersPatch, reset?: string[] }
  note?: string
  actor?: string
  at: string
  undoneAt?: string
}

export interface PanelChurch {
  id: string
  slug: string
  country: string
  status: ChurchStatus
  origin: string
  email: string | null
  panel: Patch | null
  record: Church
  sameAs: { slug: string, name: string } | null
  inbox: Array<InboxRef & { kind: InboxKind, status: InboxStatus, at: string, body: Submission | ReportBody }>
  events: PanelEvent[]
}

export type PanelCountry = Omit<CountryPayload, 'churches'>

export interface Saved { event: number, church: PanelChurch }
export interface Undone { kind: EventKind, inbox: InboxRef | null, church: PanelChurch | null, organization: string | null }

export interface HistoryPage {
  total: number
  items: Array<PanelEvent & { church?: Omit<ChurchRef, 'id'>, organization?: { slug: string, names: Names }, inbox?: InboxRef }>
}

/** Um lugar achado pela busca de endereços. */
export interface FoundPlace {
  lat: number
  lng: number
  label: string
  city?: string
  /** Sigla do estado, quando a busca diz. */
  region?: string
  regionName?: string
  postalCode?: string
  approximate?: boolean
}

export interface GooglePlace { name: string, address: string, phone?: string, website?: string, url?: string, lat?: number, lng?: number }
