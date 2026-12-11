/**
 * "Saúde do áudio" (API: GET /admin/audio/health, GET /admin/audio/budget and
 * `languages` in GET /admin/audio/readiness). Aggregates only: no office line.
 */

/** Per language, the offices of the window a reader can play (missing no clip). */
export interface AudioReadinessLanguage {
  language: string
  books: number
  offices: number
  playable_offices: number
  playable_percentage: number | null
  /** The same share weighted by the readers of each book × Bible (0–1); null before anyone chose. */
  weighted_playable_share: number | null
  readers: number
  /** Readers of Bibles the nightly run does not compute. */
  readers_not_measured: number
}

export interface AudioOpeningCounts {
  openings: number
  complete: number
  partial: number
  unavailable: number
}

export interface AudioOpeningTotals extends AudioOpeningCounts {
  complete_share: number | null
  with_audio_share: number | null
}

export interface AudioHealthLanguage extends AudioOpeningTotals {
  language: string
  previous: AudioOpeningTotals
  series: Array<AudioOpeningCounts & { date: string }>
  pairs: Array<AudioOpeningCounts & { prayer_book_code: string; name: string; bible_version: string }>
}

export type AudioGapCause = 'escritura_nao_narrada' | 'texto_nao_narrado' | 'variante_fora_da_matriz' | 'texto_sem_contexto'

export interface AudioGapGroup {
  language: string
  cause: AudioGapCause | string
  source: string
  needs_code: boolean
  openings: number
  lines: number
  /** What narrating the group would cost: one opening per day, book, office and Bible. */
  characters: number
  books: Array<{ prayer_book_code: string; name: string; openings: number }>
  offices: string[]
  bible_versions: string[]
  first_day: string
  last_day: string
}

export interface AudioHealthResponse {
  start_date: string
  end_date: string
  days: number
  languages: AudioHealthLanguage[]
  gaps: {
    groups: AudioGapGroup[]
    total_groups: number
    rest: { openings: number; lines: number; characters: number }
  }
}

export interface AudioBudgetBalance {
  tier?: string | null
  status?: string | null
  credits_used: number
  credits_limit: number
  credits_remaining: number
  characters_remaining: number
  resets_at?: string | null
}

export interface AudioBudgetProvider {
  provider: string
  provider_name: string | null
  languages: string[]
  billing: 'paid' | 'free' | 'unpriced'
  month: { characters: number; clips: number; regenerations: number; usd: number | null }
  credits_spent?: number
  balance?: AudioBudgetBalance | null
  balance_error?: string | null
  free_until?: string
  free_days_left?: number
}

export interface AudioBudgetCap {
  language: string
  provider: string
  provider_name: string | null
  monthly_characters: number
  operation_characters: number
  spent_characters: number
  remaining_characters: number
  used_share: number
  enforced: boolean
  /** What the generations queued or running may still buy (API with the spending guard). */
  committed_characters?: number
  reserve_ratio?: number
}

export interface AudioBudgetResponse {
  month: string
  checked_at: string
  providers: AudioBudgetProvider[]
  caps: AudioBudgetCap[]
}
