export interface GlossaryTerm {
  id: string
  term: string
  definition: string
  relatedTerms?: string[]
  /** Id da igreja na rede de episcopado histórico (`/episcopado/jurisdicao/{id}`). */
  jurisdictionId?: string
}
