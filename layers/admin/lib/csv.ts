import type { FoundChurch } from './types'

const COLUMNS: Array<[string, (church: FoundChurch) => unknown]> = [
  ['Nome', (church) => church.name],
  ['País', (church) => church.country],
  ['Estado', (church) => church.region],
  ['Cidade', (church) => church.city],
  ['Endereço', (church) => church.address],
  ['CEP', (church) => church.postalCode],
  ['Jurisdição', (church) => church.organization],
  ['Diocese', (church) => church.diocese],
  ['Horários', (church) => church.services?.filter((service) => service.time).map((service) => `${service.day} ${service.time}`).join('; ')],
  ['Telefone', (church) => church.links?.phone],
  ['Site', (church) => church.links?.website],
  ['Instagram', (church) => church.links?.instagram],
  ['Latitude', (church) => church.lat],
  ['Longitude', (church) => church.lng],
  ['Endereço no site', (church) => church.slug],
]

/** Planilhas executam o que começa com estes sinais: um nome malicioso viraria fórmula. Números e telefones não. */
const isFormula = (text: string) => /^[=@\t\r]/.test(text) || /^[+-](?![\d\s().-]+$)/.test(text)

export function csvCell(value: unknown): string {
  const text = value === undefined || value === null ? '' : String(value)
  const safe = isFormula(text) ? `'${text}` : text
  return /[",;\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Com a marca que faz o Excel ler os acentos. */
export const toCsv = (churches: FoundChurch[]) =>
  `\uFEFF${[COLUMNS.map(([title]) => title), ...churches.map((church) => COLUMNS.map(([, read]) => read(church)))].map((row) => row.map(csvCell).join(',')).join('\n')}\n`
