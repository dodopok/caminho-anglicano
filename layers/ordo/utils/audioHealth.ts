import type {
  AudioBudgetProvider,
  AudioBudgetResponse,
  AudioGapGroup,
  AudioHealthLanguage,
  AudioHealthResponse,
  AudioReadinessLanguage
} from '../types/audioHealth'
import type { AudioReadinessResponse } from '../types/audio'
import { comparePeriods, type Comparison } from './compare'
import { compact, number } from './audio'

/**
 * "Saúde do áudio": per language, how many offices of the next days a reader
 * can play and what the readers really met when opening one; the gaps in a
 * few groups; and what narration spends. Pure functions over the API's
 * aggregates, so the component only draws.
 */

export type HealthTone = 'ok' | 'warn' | 'danger' | 'quiet'

const LANGUAGE_NAMES: Record<string, string> = {
  pt: 'Português', 'pt-BR': 'Português', 'pt-PT': 'Português (Portugal)', en: 'Inglês', es: 'Espanhol', cy: 'Galês', zh: 'Chinês', sw: 'Suaíli'
}

export const audioLanguageName = (code?: string | null) => {
  if (!code) return 'Outro idioma'
  return LANGUAGE_NAMES[code] || LANGUAGE_NAMES[code.split('-')[0]] || code
}

/** Green from 98%, amber from 90%, red below (plan v2, 4.3). */
export const shareTone = (share?: number | null): HealthTone => {
  if (share === null || share === undefined || !Number.isFinite(share)) return 'quiet'
  if (share >= 0.98) return 'ok'
  if (share >= 0.9) return 'warn'
  return 'danger'
}

export const healthPercent = (share?: number | null) => {
  if (share === null || share === undefined || !Number.isFinite(share)) return '—'
  const value = share * 100
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: value >= 99.5 || value < 10 ? 1 : 0 })}%`
}

const CAUSES: Record<string, string> = {
  escritura_nao_narrada: 'Escritura não narrada',
  texto_nao_narrado: 'Texto do livro não narrado',
  variante_fora_da_matriz: 'Variante fora da matriz (provável)',
  texto_sem_contexto: 'Texto que pede contexto'
}

export const gapCauseLabel = (cause: string) => CAUSES[cause] || cause

const SOURCES: Record<string, string> = {
  collects: 'Coletas',
  office_texts: 'Textos do livro',
  office_lines: 'Falas compostas (anúncios, aleluias)'
}

export const gapSourceLabel = (source: string) => {
  const [kind, corpus] = source.split(':', 2)
  if (kind === 'scripture' && corpus) return `Bíblia ${corpus.toUpperCase()}`
  if (kind === 'psalms' && corpus) return `Salmos · ${corpus.toUpperCase()}`
  return SOURCES[source] || source
}

/** The share a language's readers can play: weighted by readers when the API says, else of every office. */
const playableShare = (row?: AudioReadinessLanguage | null) => {
  if (!row) return null
  if (row.weighted_playable_share !== null && row.weighted_playable_share !== undefined) return row.weighted_playable_share
  return row.offices ? row.playable_offices / row.offices : null
}

export interface LanguageHealth {
  language: string
  label: string
  /** Offices a reader can play in the next 7 and 28 days (0–1), or null when not measured. */
  playable7: number | null
  playable28: number | null
  offices7: number | null
  playableOffices7: number | null
  readersNotMeasured: number
  tone: HealthTone
  /** Openings of the period with the whole track, and with any audio (0–1). */
  complete: number | null
  withAudio: number | null
  openings: number
  delta: Comparison | null
  /** Share of complete openings per day, for the sparkline (days without openings left out). */
  trend: number[]
  counts: { complete: number; partial: number; unavailable: number }
  pairs: AudioHealthLanguage['pairs']
}

const sameLanguage = (left: string, right: string) => left === right || left.split('-')[0] === right.split('-')[0]

/**
 * One card per language that has offices or openings, the most read first.
 * Either source may be missing (an API from before it): the other still draws.
 */
export const languageHealth = (
  readiness7: AudioReadinessResponse | null,
  readiness28: AudioReadinessResponse | null,
  health: AudioHealthResponse | null
): LanguageHealth[] => {
  const forecast = readiness7?.languages || []
  const later = readiness28?.languages || []
  const openings = health?.languages || []
  const codes: string[] = []
  for (const code of [...forecast.map(row => row.language), ...openings.map(row => row.language)]) {
    if (!codes.some(item => sameLanguage(item, code))) codes.push(code)
  }

  return codes.map(code => {
    const week = forecast.find(row => sameLanguage(row.language, code)) || null
    const month = later.find(row => sameLanguage(row.language, code)) || null
    const opened = openings.find(row => sameLanguage(row.language, code)) || null
    const playable7 = playableShare(week)
    const complete = opened?.complete_share ?? null
    const previous = opened?.previous?.complete_share ?? null
    return {
      language: code,
      label: audioLanguageName(code),
      playable7,
      playable28: playableShare(month),
      offices7: week?.offices ?? null,
      playableOffices7: week?.playable_offices ?? null,
      readersNotMeasured: week?.readers_not_measured || 0,
      tone: shareTone(playable7),
      complete,
      withAudio: opened?.with_audio_share ?? null,
      openings: opened?.openings || 0,
      delta: opened?.previous?.openings && complete !== null && previous !== null
        ? comparePeriods(complete * 100, previous * 100, { kind: 'rate' })
        : null,
      trend: (opened?.series || []).filter(day => day.openings > 0).map(day => day.complete / day.openings * 100),
      counts: { complete: opened?.complete || 0, partial: opened?.partial || 0, unavailable: opened?.unavailable || 0 },
      pairs: opened?.pairs || []
    }
  }).sort((left, right) => right.openings - left.openings || left.label.localeCompare(right.label))
}

export interface GapRow {
  key: string
  cause: string
  where: string
  language: string
  needsCode: boolean
  openings: string
  characters: string
  books: string
}

/** The API's groups (at most 10), written out. */
export const gapRows = (groups: AudioGapGroup[] = []): GapRow[] => groups.map(group => ({
  key: `${group.language}|${group.cause}|${group.source}`,
  cause: gapCauseLabel(group.cause),
  where: gapSourceLabel(group.source),
  language: audioLanguageName(group.language),
  needsCode: group.needs_code,
  openings: number(group.openings),
  characters: compact(group.characters),
  books: group.books.slice(0, 3).map(book => book.name).join(', ') + (group.books.length > 3 ? ` e mais ${group.books.length - 3}` : '')
}))

const dayMonth = (value?: string | null) => {
  if (!value) return null
  const [year, month, day] = value.slice(0, 10).split('-')
  return year && month && day ? `${day}/${month}` : null
}

export interface BudgetCard {
  key: string
  name: string
  languages: string
  /** The headline: the balance, the free period or what the month spent. */
  value: string
  unit?: string
  lines: string[]
  /** The Portuguese cap: spent of the month's cap, 0–1. */
  cap: { share: number; text: string } | null
  tone: HealthTone
}

const providerCard = (row: AudioBudgetProvider, caps: AudioBudgetResponse['caps']): BudgetCard => {
  const lines = [`Este mês: ${compact(row.month.characters)} caracteres${row.month.regenerations ? ` · ${number(row.month.regenerations)} regravações` : ''}`]
  let value = compact(row.month.characters)
  let unit: string | undefined = 'caracteres no mês'
  let tone: HealthTone = 'quiet'

  if (row.provider === 'elevenlabs') {
    if (row.balance) {
      value = compact(row.balance.credits_remaining)
      unit = 'créditos'
      lines.unshift(`≈ ${compact(row.balance.characters_remaining)} caracteres de saldo${row.balance.resets_at ? ` · renova em ${dayMonth(row.balance.resets_at)}` : ''}`)
      tone = row.balance.characters_remaining < (caps[0]?.operation_characters || 40_000) ? 'danger' : 'ok'
    } else {
      lines.unshift('Saldo indisponível agora')
    }
  }
  if (row.free_until) {
    value = String(row.free_days_left ?? '—')
    unit = row.free_days_left === 1 ? 'dia grátis' : 'dias grátis'
    lines.unshift(`Grátis até ${dayMonth(row.free_until)}`)
    tone = (row.free_days_left ?? 0) <= 7 ? 'warn' : 'ok'
  }

  const cap = caps.find(item => item.provider === row.provider)
  return {
    key: row.provider,
    name: row.provider_name || row.provider,
    languages: row.languages.map(audioLanguageName).filter((item, index, all) => all.indexOf(item) === index).join(', '),
    value,
    unit,
    lines,
    cap: cap
      ? {
          share: Math.min(cap.used_share, 1),
          text: `Teto do português: ${compact(cap.spent_characters)} de ${compact(cap.monthly_characters)} caracteres no mês · até ${compact(cap.operation_characters)} por geração` +
            (cap.committed_characters ? ` · ${compact(cap.committed_characters)} reservados para gerações na fila` : '')
        }
      : null,
    tone
  }
}

export const budgetCards = (budget: AudioBudgetResponse | null): BudgetCard[] =>
  budget ? budget.providers.map(row => providerCard(row, budget.caps)) : []
