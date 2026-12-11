/**
 * Narration proposals and "Gerando agora" (API: GET/POST/PATCH
 * /api/v1/admin/audio/proposals…, GET /api/v1/admin/audio/generating).
 */

export interface AudioProposalItem {
  key: string
  prayer_book_code: string
  prayer_book_name?: string
  language?: string
  provider?: string
  bible_version: string
  default_bible?: boolean
  start_date: string
  end_date: string
  days: number
  bucket?: 'near' | 'later'
  characters: number
  offices?: number
  missing_offices?: number
  readers: number
  score: number
  character_budget: number
  fits: boolean
  too_big?: boolean
  included: boolean
}

export type AudioProposalStatus = 'pending' | 'waiting_credit' | 'approved' | 'dismissed' | 'expired'

export interface AudioProposal {
  id: number
  kind?: string
  status: AudioProposalStatus
  language: string
  provider: string
  provider_name?: string | null
  week_start: string
  margin: number
  reason?: string | null
  computed_at?: string | null
  approved_by?: string | null
  approved_at?: string | null
  dismissed_by?: string | null
  dismissed_at?: string | null
  operation_ids: number[]
  totals: {
    items: number
    characters: number
    character_budget: number
    credits: number | null
    usd: number | null
    balance_share: number | null
    estimated_seconds: number
    readers: number
  }
  waiting: { items: number; characters: number }
  items: AudioProposalItem[]
}

export interface AudioProposalBudget {
  provider: string
  provider_name?: string | null
  monthly_character_cap: number | null
  plannable_characters: number | null
  operation_character_cap: number | null
  available_characters: number | null
}

export interface AudioNeedsCode {
  prayer_book_code: string
  bible_version: string
  cause: string
  openings: number
  characters: number
}

export interface AudioProposalsResponse {
  proposals: AudioProposal[]
  budgets: AudioProposalBudget[]
  needs_code: AudioNeedsCode[]
}

export interface AudioProposalApproval {
  proposal: AudioProposal
  operations: Array<{ key: string; status: 'created' | 'conflict'; error?: string; operation?: { id: number } }>
}

export type SlotPriority = 'today' | 'week' | 'month' | 'catalog'

export interface AudioGeneratingOperation {
  id: number
  kind: string
  status: string
  prayer_book_code: string | null
  started_at: string | null
  processed_items: number
  total_items: number
  generated_characters: number
  character_budget: number | null
  characters_per_minute: number | null
  eta_at: string | null
}

export interface AudioGeneratingProvider {
  provider: string
  provider_name?: string | null
  slots: { size: number; in_use: number } | null
  waiting: Record<SlotPriority, number> | null
  breaker: { state: 'closed' | 'open' | 'probing'; failures: number; resumes_in: number | null; paused_seconds: number | null } | null
  updated_at?: string | null
  stale: boolean
  queued: number
  operations: AudioGeneratingOperation[]
}

export interface AudioGeneratingResponse {
  checked_at: string
  providers: AudioGeneratingProvider[]
}
