import { describe, expect, it } from 'vitest'
import type { CustomRosaryStep } from '../types/dashboard'
import { cordSummary, drawCord, isDecadeRosary, rosaryCord, stepSections } from './rosaryCord'

const step = (step_type: string, title: string, text = title, number?: number): CustomRosaryStep =>
  ({ step_type, title, display_title: number ? `${title} ${number}` : title, text })

// The five-decade rosary as the app's template builds it, with a mystery
// before each decade.
const decades = (): CustomRosaryStep[] => [
  step('cross', 'A Cruz'),
  step('invitatory', 'Conta grande', 'Pai nosso'),
  ...[1, 2, 3].map(() => step('pendant', 'Conta inicial', 'Ave, Maria')),
  ...[1, 2, 3, 4, 5].flatMap(decade => [
    step('reflection', `${decade}º mistério`, `Mistério ${decade}`),
    step('cruciform', 'Conta grande', 'Pai nosso', decade),
    ...Array.from({ length: 10 }, (_, bead) => step('week', 'Conta da dezena', 'Ave, Maria', bead + 1))
  ]),
  step('dismissal', 'Despedida')
]

// The Anglican rosary: four weeks of seven, the cruciform prayed again on the way out.
const anglican = (): CustomRosaryStep[] => [
  step('cross', 'Cruz'),
  step('invitatory', 'Invitatório'),
  ...[1, 2, 3, 4].flatMap(lap => [
    step('cruciform', 'Cruciforme', 'Glória', lap),
    ...Array.from({ length: 7 }, (_, bead) => step('week', 'Conta de semana', 'Senhor Jesus', bead + 1))
  ]),
  step('cruciform', 'Pai Nosso', 'Pai nosso', 1),
  step('dismissal', 'Despedida')
]

describe('rosaryCord', () => {
  it('reads the five-decade rosary as a ring of 55 with three beads on the pendant', () => {
    const cord = rosaryCord(decades())
    expect(cord.ring).toHaveLength(55)
    expect(cord.ring.filter(bead => bead === 'cruciform')).toHaveLength(5)
    expect(cord).toMatchObject({ pendantCount: 3, hasCross: true, hasInvitatory: true, lapCount: 5, beadsPerLap: 10, isRing: true, isDecades: true })
    expect(cordSummary(cord)).toBe('5 dezenas de 10 contas')
  })

  it('gives each mystery the decade it opens', () => {
    const steps = decades()
    const cord = rosaryCord(steps)
    const mysteryLaps = steps.flatMap((item, index) => item.step_type === 'reflection' ? [cord.lapOfStep[index]] : [])
    expect(mysteryLaps).toEqual([1, 2, 3, 4, 5])
  })

  it('keeps the Anglican ring at 32 beads when the cruciform is prayed again on the way out', () => {
    const cord = rosaryCord(anglican())
    expect(cord.ring).toHaveLength(32)
    expect(cord).toMatchObject({ pendantCount: 0, lapCount: 4, beadsPerLap: 7, isRing: true, isDecades: false })
    expect(cordSummary(cord)).toBe('4 voltas de 7 contas')
  })

  it('does not force a ring on beads that make no regular laps', () => {
    const cord = rosaryCord([step('week', 'Conta'), step('week', 'Conta'), step('dismissal', 'Fim')])
    expect(cord.isRing).toBe(false)
    expect(drawCord(cord)).toBeNull()
  })
})

describe('isDecadeRosary', () => {
  it('reads the blocks the queue carries', () => {
    expect(isDecadeRosary({ blocks: [{ steps: [{ step_type: 'cross' }, { step_type: 'pendant' }] }] })).toBe(true)
    expect(isDecadeRosary({ blocks: [{ steps: [{ step_type: 'cross' }, { step_type: 'week' }] }] })).toBe(false)
    expect(isDecadeRosary({})).toBe(false)
  })
})

describe('stepSections', () => {
  it('splits the five-decade rosary into opening, decades and closing', () => {
    const sections = stepSections(decades())
    expect(sections.map(section => section.heading)).toEqual(['Abertura', '1ª dezena', '2ª dezena', '3ª dezena', '4ª dezena', '5ª dezena', 'Encerramento'])
  })

  it('merges a decade into rows with plain titles and names the pendant beads', () => {
    const [opening, first] = stepSections(decades())
    expect(opening!.groups.map(group => [group.label, group.count, group.place])).toEqual([
      ['A Cruz', 1, undefined],
      ['Conta grande', 1, 'Conta grande do pingente'],
      ['Conta inicial', 3, 'Contas pequenas do pingente']
    ])
    expect(first!.groups.map(group => [group.label, group.count])).toEqual([
      ['1º mistério', 1],
      ['Conta grande 1', 1],
      ['Conta da dezena', 10]
    ])
    expect(first!.groups[2]!.texts).toEqual([{ text: 'Ave, Maria', n: 10 }])
  })

  it('reads any other rosary as one list, keeping the numbered title of a single bead', () => {
    const sections = stepSections(anglican())
    expect(sections).toHaveLength(1)
    expect(sections[0]!.heading).toBe('')
    expect(sections[0]!.groups.slice(2, 4).map(group => [group.label, group.count])).toEqual([['Cruciforme 1', 1], ['Conta de semana', 7]])
    expect(sections[0]!.groups.every(group => !group.place)).toBe(true)
  })
})

describe('drawCord', () => {
  it('hangs the cross, the large bead and the three small beads below the ring', () => {
    const drawing = drawCord(rosaryCord(decades()))!
    const ring = drawing.beads.filter(bead => bead.kind === 'cruciform' || bead.kind === 'week')
    const pendant = drawing.beads.filter(bead => bead.kind === 'pendant')
    const large = drawing.beads.find(bead => bead.kind === 'invitatory')!
    expect(ring).toHaveLength(55)
    expect(pendant).toHaveLength(3)
    const ringBottom = drawing.thread.cy + drawing.thread.r
    expect(pendant.every(bead => bead.y > ringBottom && bead.y < large.y)).toBe(true)
    expect(drawing.cross!.y).toBeGreaterThan(large.y)
    expect(drawing.height).toBeGreaterThan(drawing.cross!.y)
  })
})
