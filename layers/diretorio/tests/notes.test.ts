import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { serviceName } from '../lib/translate'

const folder = join(process.cwd(), 'layers/diretorio/data/igrejas')
interface Sheet {
  data: { services?: Array<{ kind?: string; label?: string }> }
}
const notes = [
  ...new Set(
    readdirSync(folder)
      .filter((file) => file.endsWith('.json'))
      .flatMap((file) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as Sheet[])
      .flatMap(({ data }) => (data.services ?? []).flatMap(({ kind, label }) => (kind === 'note' && label ? [label] : []))),
  ),
]
const inPortuguese = (note: string) => serviceName(note, 'pt')

describe('avisos que vêm com os horários', () => {
  it('traduz a frase e o que muda dentro dela', () => {
    expect(inPortuguese('From April to September there is a service every Sunday at 3pm.')).toBe('De abril a setembro, há culto todos os domingos às 15h.')
    expect(inPortuguese('In Lent the Wednesday service is at 7pm.')).toBe('Na Quaresma, o culto de quarta é às 19h.')
    expect(inPortuguese('Service on the 1st Sunday of the month. Check the time with the church.')).toBe(
      'Culto no 1º domingo do mês. Confirme a hora com a igreja.',
    )
  })

  it('deixa como está a frase sem forma conhecida', () => {
    expect(inPortuguese('Bring your own chair and a hat.')).toBe('Bring your own chair and a hat.')
  })

  it('não sobra palavra inglesa em nenhum aviso', () => {
    const english = /\b(and|from|with|there|services?|check|only|every|months?|sundays?)\b/i
    expect(notes.map(inPortuguese).filter((note) => english.test(note))).toEqual([])
  })
})
