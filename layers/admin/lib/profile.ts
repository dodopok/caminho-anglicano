import type { Topic } from '../../diretorio/lib/types'
import type { ChurchForm } from './form'
import { POSITIONS } from './labels'
import { valuesOf } from './notice'
import type { AnswersPatch, ReportDetails } from './types'

/** As posições que um aviso sobre uma jurisdição ou diocese pede. */
export function organizationTopics(details: ReportDetails | null | undefined): ChurchForm['answers'] {
  const answers: ChurchForm['answers'] = {}
  for (const { id, max, options } of POSITIONS) {
    const chosen = valuesOf(details, id).filter((value) => options.some((option) => option.value === value))
    if (chosen.length) answers[id as Topic] = max > 1 ? [chosen.slice(0, max), []] : chosen[0]!
  }
  return answers
}

/** Só o que mudou, no formato que o banco guarda. */
export function answersPatch(from: ChurchForm['answers'], to: ChurchForm['answers'], source?: string): AnswersPatch {
  const patch: Record<string, unknown> = {}
  for (const { id } of POSITIONS) if (JSON.stringify(from[id]) !== JSON.stringify(to[id])) patch[id] = to[id] ? { value: to[id], ...(source && { sources: [source] }) } : null
  return patch as AnswersPatch
}
