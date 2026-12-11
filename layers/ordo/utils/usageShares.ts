import type { UsageShareContent, UsageShareRow } from '../types/usage'

// The Compartilhamentos section of the Uso tab: `GET admin/usage/shares`
// (estevao-api, rollup version 5) turned into what the cards show. What a
// card carried (a saint, a Bible passage, a season, a rosary) and the day it showed
// come only from the app release that sends them. Every
// count here is a sum of the API's rows; people are not added up, because
// the rows' person-days are exact only for each combination.

export const OPENED = 'share_sheet_opened'
export const CHANGED = 'share_option_changed'
export const PERFORMED = 'share_performed'

/** The sheets of the app and the web (`share_surface`). */
export const SHARE_SURFACE_LABELS: Record<string, string> = {
  saint: 'Santo do dia',
  readings: 'Leituras',
  verse_selection: 'Versículos marcados',
  office: 'Ofício',
  office_invite: 'Convite para o ofício',
  season: 'Tempo litúrgico',
  streak: 'Sequência',
  wrapped: 'Retrospectiva',
  exam_result: 'Resultado do exame',
  group_link: 'Link do grupo',
  meeting_summary: 'Resumo do encontro',
  rosary: 'Rosário'
}

/** The cards (`share_option`), as the sheets name them. */
export const SHARE_OPTION_LABELS: Record<string, string> = {
  saint_classic: 'Clássico',
  saint_text: 'Com texto',
  saint_window: 'Janela',
  readings: 'Leituras',
  verse: 'Versículo',
  readings_list: 'Lista de leituras',
  prayer: 'Oração',
  season: 'Tempo',
  streak_classic: 'Sequência clássica',
  streak_vitral: 'Sequência vitral',
  invite_qr: 'QR do convite',
  invite_image: 'Imagem do convite',
  link: 'Link',
  text: 'Texto',
  summary: 'Resumo',
  rosary: 'Rosário'
}

export const SHARE_FORMAT_LABELS: Record<string, string> = {
  story: 'Story',
  feed: 'Feed',
  square: 'Quadrado',
  text: 'Texto',
  link: 'Link',
  qr: 'QR'
}

/** The day the card shows, against the reader's today (`date_relation`). */
export const DATE_RELATION_LABELS: Record<string, string> = {
  today: 'Hoje',
  yesterday: 'Ontem',
  tomorrow: 'Amanhã',
  past: 'Um dia passado',
  future: 'Um dia futuro'
}

/** The words for a property's value; an unknown one is shown as sent. */
export const shareLabel = (labels: Record<string, string>, value: string | null) =>
  value === null ? 'Não informado' : labels[value] || value

export interface ShareTotals {
  /** Sheets opened. */
  opened: number
  /** Card, format or style changed inside a sheet. */
  changed: number
  /** Every `share_performed`, whatever came of it. */
  performed: number
  /** `share_performed` that left through the system sheet. */
  shared: number
  /** `share_performed` saved to the photos (or downloaded). */
  saved: number
}

const empty = (): ShareTotals => ({ opened: 0, changed: 0, performed: 0, shared: 0, saved: 0 })

const add = <T extends ShareTotals>(totals: T, row: UsageShareRow): T => {
  const count = row.count || 0
  if (row.event === OPENED) totals.opened += count
  if (row.event === CHANGED) totals.changed += count
  if (row.event === PERFORMED) {
    totals.performed += count
    if (row.share_result === 'shared') totals.shared += count
    if (row.share_result === 'saved') totals.saved += count
  }
  return totals
}

/** Only one sheet's rows, or all of them. */
export const rowsOf = (rows: UsageShareRow[], surface: string | null) =>
  surface ? rows.filter(row => row.share_surface === surface) : rows

export const shareTotals = (rows: UsageShareRow[]): ShareTotals => rows.reduce<ShareTotals>(add, empty())

/** Shared or saved: an image that left the sheet. */
export const sent = (totals: Pick<ShareTotals, 'shared' | 'saved'>) => totals.shared + totals.saved

/** Of the sheets opened, how many ended in an image shared or saved (0–1), or null. */
export const reachedRate = (totals: ShareTotals) => totals.opened ? sent(totals) / totals.opened : null

export interface ShareLine extends ShareTotals {
  key: string
  label: string
}

type Column = 'share_surface' | 'share_option' | 'share_format' | 'date_relation'

const LABELS: Record<Column, Record<string, string>> = {
  share_surface: SHARE_SURFACE_LABELS,
  share_option: SHARE_OPTION_LABELS,
  share_format: SHARE_FORMAT_LABELS,
  date_relation: DATE_RELATION_LABELS
}

/**
 * The rows added up by one property: per sheet, per card, per format or per
 * day shown. A row without the property is left out (a sheet opened carries
 * no format, a sheet that is not a saint's carries no day). Sorted by
 * images that left the sheet, then by sheets opened.
 */
export const sharesBy = (rows: UsageShareRow[], column: Column): ShareLine[] => {
  const lines = new Map<string, ShareLine>()
  rows.forEach(row => {
    const value = row[column]
    if (!value) return
    const line = lines.get(value) || { key: value, label: shareLabel(LABELS[column], value), ...empty() }
    lines.set(value, add(line, row))
  })
  return [...lines.values()].sort((a, b) => sent(b) - sent(a) || b.performed - a.performed || b.opened - a.opened || a.key.localeCompare(b.key))
}

/** The days a card showed, in the order of the calendar, not of the counts. */
export const daysShown = (rows: UsageShareRow[]): ShareLine[] => {
  const order = Object.keys(DATE_RELATION_LABELS)
  return sharesBy(rows.filter(row => row.event === OPENED), 'date_relation')
    .sort((a, b) => (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99))
}

export interface ShareChoice {
  option: string
  format: string | null
  label: string
  count: number
}

/** The card and format that left the sheet most often (shared or saved), or null. */
export const topChoice = (rows: UsageShareRow[]): ShareChoice | null => {
  const counts = new Map<string, ShareChoice>()
  rows.forEach(row => {
    if (row.event !== PERFORMED || !row.share_option || !['shared', 'saved'].includes(row.share_result || '')) return
    const key = `${row.share_option}|${row.share_format || ''}`
    const option = shareLabel(SHARE_OPTION_LABELS, row.share_option)
    const choice = counts.get(key) || {
      option: row.share_option,
      format: row.share_format,
      label: row.share_format ? `${option} em ${shareLabel(SHARE_FORMAT_LABELS, row.share_format).toLowerCase()}` : option,
      count: 0
    }
    choice.count += row.count || 0
    counts.set(key, choice)
  })
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))[0] || null
}

/**
 * Whether the rows already say which day a card showed: the app sends
 * `content_slug` and `date_relation` only from the store release that
 * carries them, so until then the counts come without them.
 */
export const hasDays = (rows: UsageShareRow[]) => rows.some(row => row.date_relation)

/** The saints of the content list, most shared first. */
export const sharedSaints = (content: UsageShareContent[]) => sharedContent(content, 'saint')

/** What a card carries, as the API's `content[].content_kind` names it. */
export type ShareKind = 'saint' | 'passage' | 'season' | 'rosary'

export interface ShareKindInfo {
  key: ShareKind
  /** The select's words ("Santos"). */
  label: string
  /** The card's title ("Santos mais compartilhados"). */
  title: string
  /** The table's column ("Santo"). */
  column: string
  /** What arrives with the new app release ("O santo"). */
  what: string
  /** Nothing of it in the period. */
  none: string
}

export const SHARE_KINDS: ShareKindInfo[] = [
  { key: 'saint', label: 'Santos', title: 'Santos mais compartilhados', column: 'Santo', what: 'O santo', none: 'Nenhum santo compartilhado no período.' },
  { key: 'passage', label: 'Passagens bíblicas', title: 'Passagens mais compartilhadas', column: 'Passagem', what: 'A passagem', none: 'Nenhuma passagem compartilhada no período.' },
  { key: 'season', label: 'Tempos litúrgicos', title: 'Tempos mais compartilhados', column: 'Tempo', what: 'O tempo litúrgico', none: 'Nenhum tempo litúrgico compartilhado no período.' },
  { key: 'rosary', label: 'Rosários', title: 'Rosários mais compartilhados', column: 'Rosário', what: 'O rosário', none: 'Nenhum rosário compartilhado no período.' }
]

export const shareKind = (key: ShareKind) => SHARE_KINDS.find(kind => kind.key === key) || SHARE_KINDS[0]!

/** One kind's lines of the content list, most shared first (the API orders them). */
export const sharedContent = (content: UsageShareContent[], kind: ShareKind) =>
  content.filter(line => line.content_kind === kind || (kind === 'saint' && line.content_kind === 'commemoration'))

/**
 * The rows of the cards that carry [kind]: the saint's sheet carries a saint;
 * the season card (its own sheet, or the readings') a season; the verse card
 * (verses marked in a reading, or the readings' verse card) a passage; the
 * rosary's sheet the catalogue rosary it shares.
 */
export const kindRows = (rows: UsageShareRow[], kind: ShareKind) => rows.filter(row => {
  if (kind === 'saint') return row.share_surface === 'saint'
  if (kind === 'season') return row.share_surface === 'season' || row.share_option === 'season'
  if (kind === 'rosary') return row.share_surface === 'rosary'
  return row.share_surface === 'verse_selection' || row.share_option === 'verse'
})

/** The kind a sheet picked above points to, when it carries only one. */
export const kindOfSurface = (surface: string | null): ShareKind | null =>
  surface === 'saint' ? 'saint' : surface === 'season' ? 'season' : surface === 'verse_selection' ? 'passage' : surface === 'rosary' ? 'rosary' : null

/** The first kind with lines, the saints otherwise. */
export const firstKind = (content: UsageShareContent[]): ShareKind =>
  SHARE_KINDS.find(kind => sharedContent(content, kind.key).length)?.key || 'saint'

/** The sheets whose cards show a day (`date_relation`). */
export const DAY_SURFACES = ['saint', 'readings', 'season', 'verse_selection']

/** "Folhas do santo": how the day card names one sheet's sheets. */
export const DAY_SURFACE_SHEETS: Record<string, string> = {
  saint: 'Folhas do santo',
  readings: 'Folhas das leituras',
  season: 'Folhas do tempo litúrgico',
  verse_selection: 'Folhas de versículos marcados'
}

/** The day sheets that had any row in the period, in the order of DAY_SURFACES; the saint's when none. */
export const daySurfaces = (rows: UsageShareRow[]) => {
  const seen = DAY_SURFACES.filter(surface => rows.some(row => row.share_surface === surface))
  return seen.length ? seen : ['saint']
}

/** The day sheet to show: the one picked above when it shows a day, else the first that already says it, else the first. */
export const firstDaySurface = (rows: UsageShareRow[], picked: string | null) => {
  if (picked && DAY_SURFACES.includes(picked)) return picked
  const surfaces = daySurfaces(rows)
  return surfaces.find(surface => hasDays(rowsOf(rows, surface))) || surfaces[0]!
}
