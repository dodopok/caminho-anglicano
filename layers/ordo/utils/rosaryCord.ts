/**
 * Reads a rosary's expanded steps the way the app and the web draw its cord
 * (ordo-app lib/core/utils/rosary_bead_layout.dart, ordo-web
 * shared/rosary/cord-layout.ts), so the review shows the same shape the
 * person will pray with.
 *
 * Each uninterrupted run of week beads is one lap of the ring, opened by a
 * cruciform. A cruciform prayed again on the way out lands on its first bead
 * instead of adding one. The cross, the invitatory (the pendant's large bead)
 * and the five-decade rosary's opening beads (`pendant`) hang off the ring. A
 * reflection, such as a decade's mystery, is no bead.
 */
import type { CustomRosaryStep } from '../types/dashboard'

export type RingBead = 'cruciform' | 'week'
export type StepPlace = 'cross' | 'invitatory' | 'pendant' | 'ring' | 'reflection' | 'dismissal'

export interface RosaryCord {
  /** Ring beads in prayer order. */
  ring: RingBead[]
  /** Small beads between the pendant's large bead and the ring: 3 in the five-decade rosary. */
  pendantCount: number
  hasCross: boolean
  hasInvitatory: boolean
  lapCount: number
  /** Week beads in each lap when every lap has the same count, else 0. */
  beadsPerLap: number
  /** Whether the beads close a ring, as the app draws them; otherwise they make a strand. */
  isRing: boolean
  /** The five-decade rosary: the only form with opening beads on the pendant. */
  isDecades: boolean
  /** Lap of each step on the ring, counted from 1; a mystery takes the lap it opens. */
  lapOfStep: Array<number | null>
  placeOfStep: Array<StepPlace | null>
}

/**
 * Step types the app from before 1.67 does not know. The API and the CMS only
 * serve a rosary that uses them to a client that asks for them, so such a
 * rosary reaches the app from 1.67 on and the web, not older apps.
 */
export const OPT_IN_STEP_TYPES = ['pendant'] as const

const KNOWN = new Set(['cross', 'invitatory', 'cruciform', 'week', 'pendant', 'reflection', 'dismissal'])

/** An unknown type counts as a week bead, as the app's parser reads it. */
const kindOf = (type?: string | null) => (type && KNOWN.has(type) ? type : 'week')

export const usesOptInStepTypes = (steps: readonly Pick<CustomRosaryStep, 'step_type'>[]) =>
  steps.some(step => (OPT_IN_STEP_TYPES as readonly string[]).includes(step.step_type || ''))

/**
 * Whether a rosary is a five-decade one, from the blocks the queue already
 * carries (the expanded steps only come with the detail).
 */
export const isDecadeRosary = (rosary: { blocks?: Array<{ steps?: Pick<CustomRosaryStep, 'step_type'>[] }>; expanded_steps?: Pick<CustomRosaryStep, 'step_type'>[] }) =>
  usesOptInStepTypes([...(rosary.blocks || []).flatMap(block => block.steps || []), ...(rosary.expanded_steps || [])])

export function rosaryCord(steps: readonly Pick<CustomRosaryStep, 'step_type'>[]): RosaryCord {
  const kinds = steps.map(step => kindOf(step.step_type))

  const runs: number[] = []
  let opensByCruciform = true
  let run = 0
  kinds.forEach((kind, index) => {
    if (kind === 'week') {
      if (run === 0 && kinds[index - 1] !== 'cruciform') opensByCruciform = false
      run += 1
      return
    }
    if (run) runs.push(run)
    run = 0
  })
  if (run) runs.push(run)

  const lapCount = runs.length
  const beadsPerLap = lapCount && runs.every(count => count === runs[0]) ? runs[0]! : 0

  const ring: RingBead[] = []
  const lapOfStep: Array<number | null> = kinds.map(() => null)
  const placeOfStep: Array<StepPlace | null> = kinds.map(() => null)
  let cruciforms = 0
  let lap = 0
  let pendantCount = 0
  let hasCross = false
  let hasInvitatory = false

  kinds.forEach((kind, index) => {
    switch (kind) {
      case 'cross':
        hasCross = true
        placeOfStep[index] = 'cross'
        break
      case 'dismissal':
        placeOfStep[index] = 'dismissal'
        break
      case 'invitatory':
        hasInvitatory = true
        placeOfStep[index] = 'invitatory'
        break
      case 'pendant':
        pendantCount += 1
        placeOfStep[index] = 'pendant'
        break
      case 'reflection':
        placeOfStep[index] = 'reflection'
        break
      case 'cruciform':
        placeOfStep[index] = 'ring'
        if (cruciforms < lapCount || !lapCount) {
          ring.push('cruciform')
          cruciforms += 1
          lap = cruciforms
          if (lapCount) lapOfStep[index] = lap
        } else {
          lapOfStep[index] = ((cruciforms - 1) % lapCount) + 1
          cruciforms += 1
        }
        break
      default:
        placeOfStep[index] = 'ring'
        ring.push('week')
        if (lap) lapOfStep[index] = lap
    }
  })

  // A mystery belongs to the decade it opens: the lap of the next ring bead.
  for (let index = kinds.length - 1, next: number | null = null; index >= 0; index -= 1) {
    if (lapOfStep[index] != null) next = lapOfStep[index]
    else if (kinds[index] === 'reflection') lapOfStep[index] = next
  }

  const ringCruciforms = ring.filter(bead => bead === 'cruciform').length
  const isRing = lapCount > 0 && beadsPerLap > 0 && opensByCruciform && ringCruciforms === lapCount && ring.length >= 8

  return { ring, pendantCount, hasCross, hasInvitatory, lapCount, beadsPerLap, isRing, isDecades: pendantCount > 0, lapOfStep, placeOfStep }
}

export interface StepGroup {
  key: string
  label: string
  count: number
  texts: Array<{ text: string; n: number }>
  /** Where the beads sit, said only where the title alone does not tell: the pendant. */
  place?: string
}

export interface StepSection {
  key: string
  /** Empty for a rosary read as one list. */
  heading: string
  groups: StepGroup[]
}

const PLACE_LABEL: Partial<Record<StepPlace, string>> = {
  invitatory: 'Conta grande do pingente',
  pendant: 'Contas pequenas do pingente'
}

/**
 * Groups the steps for reading: consecutive beads of the same type and title
 * become one row, and repeated texts inside it show once with a count. A row
 * of one bead keeps the API's numbered title ("Cruciforme 2"); a row of many
 * shows the plain title, since the count says how many.
 *
 * The five-decade rosary reads in sections (opening, each decade, closing);
 * any other rosary reads as one list, as before.
 */
export function stepSections(steps: readonly CustomRosaryStep[], cord: RosaryCord = rosaryCord(steps)): StepSection[] {
  const sectionOf = (index: number) => {
    if (!cord.isDecades) return ''
    const lap = cord.lapOfStep[index]
    if (lap != null) return `${lap}ª dezena`
    const seenRing = cord.lapOfStep.slice(0, index).some(value => value != null)
    return seenRing ? 'Encerramento' : 'Abertura'
  }

  const sections: StepSection[] = []
  let current: { type: string; title: string; group: StepGroup } | null = null
  steps.forEach((step, index) => {
    const heading = sectionOf(index)
    let section = sections[sections.length - 1]
    if (!section || section.heading !== heading) {
      section = { key: `s${index}`, heading, groups: [] }
      sections.push(section)
      current = null
    }
    const type = step.step_type || ''
    const title = (step.title || step.display_title || '').trim()
    const text = (step.text || '').trim()
    const previous = current as { type: string; title: string; group: StepGroup } | null
    if (previous && previous.type === type && previous.title === title) {
      const group = previous.group
      group.count += 1
      group.label = title || 'Conta'
      const last = group.texts[group.texts.length - 1]
      if (last && last.text === text) last.n += 1
      else group.texts.push({ text, n: 1 })
      return
    }
    const place = cord.isDecades ? PLACE_LABEL[cord.placeOfStep[index] as StepPlace] : undefined
    const group: StepGroup = {
      key: `${index}-${type}-${title}`,
      label: (step.display_title || step.title || '').trim() || 'Conta',
      count: 1,
      texts: [{ text, n: 1 }],
      ...(place ? { place } : {})
    }
    section.groups.push(group)
    current = { type, title, group }
  })
  return sections
}

export interface CordDrawing {
  width: number
  height: number
  thread: { cx: number; cy: number; r: number; tail: { x: number; y1: number; y2: number } }
  beads: Array<{ x: number; y: number; r: number; kind: 'cruciform' | 'week' | 'pendant' | 'invitatory' }>
  cross: { x: number; y: number; size: number } | null
  /** Vertical span of the pendant's beads, for the label beside it. */
  pendantSpan: { top: number; bottom: number } | null
}

/**
 * Places the beads of a ring cord: the ring on top, its first bead just past
 * the joint and the beads running round, and the pendant hanging below with
 * its small beads, the large bead and the cross.
 */
export function drawCord(cord: RosaryCord): CordDrawing | null {
  if (!cord.isRing) return null
  const width = 200
  const cx = width / 2
  const r = 70
  const cy = r + 10
  const count = cord.ring.length
  const step = (Math.PI * 2) / (count + 1)
  const beads: CordDrawing['beads'] = cord.ring.map((kind, index) => {
    // The joint sits at the bottom of the ring; one empty slot keeps it clear.
    const angle = Math.PI / 2 + step * (index + 1)
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), r: kind === 'cruciform' ? 5 : count > 40 ? 3 : 3.8, kind }
  })
  let y = cy + r + 6
  const pendantTop = y + 8
  for (let index = 0; index < cord.pendantCount; index += 1) {
    y += 13
    beads.push({ x: cx, y, r: 3.6, kind: 'pendant' })
  }
  if (cord.hasInvitatory) {
    y += cord.pendantCount ? 16 : 18
    beads.push({ x: cx, y, r: 5, kind: 'invitatory' })
  }
  const pendantSpan = cord.pendantCount || cord.hasInvitatory ? { top: pendantTop - 6, bottom: y + 6 } : null
  let cross: CordDrawing['cross'] = null
  if (cord.hasCross) {
    y += 22
    cross = { x: cx, y, size: 16 }
  }
  const tailEnd = cross ? y - cross.size / 2 : y
  return {
    width,
    height: Math.ceil(y + (cross ? cross.size : 8) + 4),
    thread: { cx, cy, r, tail: { x: cx, y1: cy + r, y2: tailEnd } },
    beads,
    cross,
    pendantSpan
  }
}

/** One line on the cord's shape: "5 dezenas de 10 contas" or "4 semanas de 7 contas". */
export function cordSummary(cord: RosaryCord): string {
  if (!cord.lapCount) return ''
  const lapWord = cord.isDecades ? ['dezena', 'dezenas'] : ['volta', 'voltas']
  const laps = `${cord.lapCount} ${cord.lapCount === 1 ? lapWord[0] : lapWord[1]}`
  return cord.beadsPerLap ? `${laps} de ${cord.beadsPerLap} contas` : laps
}
