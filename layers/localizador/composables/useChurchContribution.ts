import type { LocationQuery } from 'vue-router'
import type { ReportChurch, ReportFieldId } from '../utils/churchReport'

type Contribution =
  | { kind: 'add' }
  | { kind: 'add-many' }
  | { kind: 'report', church: ReportChurch | null, field: ReportFieldId | null }

/**
 * Cadastrar igreja e avisar um erro, de qualquer página do site. As janelas ficam
 * montadas uma vez só, no app.vue (ChurchContributionModals); os botões só chamam aqui.
 */
export function useChurchContribution() {
  const contribution = useState<Contribution | null>('church-contribution', () => null)

  function openAdd() {
    contribution.value = { kind: 'add' }
  }

  function openAddMany() {
    contribution.value = { kind: 'add-many' }
  }

  /** Sem igreja, a janela começa perguntando qual é. */
  function openReport(church: ReportChurch | null = null, field: ReportFieldId | null = null) {
    contribution.value = { kind: 'report', church, field }
  }

  function close() {
    contribution.value = null
  }

  /** Links para compartilhar: /igrejas?cadastrar e /igrejas?avisar já abrem a janela. */
  function openFromQuery(query: LocationQuery) {
    if ('cadastrar' in query) openAdd()
    else if ('avisar' in query) openReport()
  }

  return { contribution, openAdd, openAddMany, openReport, openFromQuery, close }
}
