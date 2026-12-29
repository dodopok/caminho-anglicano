import type { Church, ChurchSchedule } from '../types/church'
import { formatSchedules } from './churchPage'

/** O que a pessoa pode apontar como errado numa igreja. A ordem é a da tela. */
export const REPORT_FIELDS = [
  { id: 'horarios', label: 'Horários dos cultos', question: 'Quais são os horários certos?', placeholder: 'Ex: domingo às 10h e quarta às 19h30' },
  { id: 'endereco', label: 'Endereço ou mapa', question: 'Qual é o endereço certo?', placeholder: 'Rua, número, bairro e cidade' },
  { id: 'lideranca', label: 'Clero', question: 'Quem serve na igreja hoje?', placeholder: 'Ex: Rev. Maria Santos' },
  { id: 'links', label: 'Site ou redes sociais', question: 'Qual é o link certo?', placeholder: 'Ex: instagram.com/igreja' },
  { id: 'nome', label: 'Nome ou jurisdição', question: 'Como é o certo?', placeholder: 'Ex: Paróquia da Trindade, IEAB' },
  { id: 'fechou', label: 'Fechou ou mudou', question: 'O que aconteceu?', placeholder: 'Ex: a igreja se mudou para outro bairro' },
  { id: 'outro', label: 'Outra coisa', question: 'O que está errado?', placeholder: 'Conte com suas palavras' }
] as const

export type ReportFieldId = (typeof REPORT_FIELDS)[number]['id']

export type ReportChurch = Pick<Church, 'id' | 'name' | 'city' | 'state'> & Partial<Church>

export function reportField(id: string | null | undefined) {
  return REPORT_FIELDS.find(field => field.id === id)
}

interface ReportedData {
  name?: string
  address?: string
  schedules?: Array<ChurchSchedule | string>
  pastors?: string[]
  socialMedia?: object
  jurisdiction?: { name: string }
}

/** O que o site mostra hoje naquele campo, para quem avisa e quem corrige compararem. */
export function currentValue(church: ReportedData, field: string | null | undefined): string {
  switch (field) {
    case 'horarios':
      return formatSchedules(church.schedules).join(', ') || 'Nenhum horário informado'
    case 'endereco':
      return church.address || ''
    case 'lideranca':
      return (church.pastors || []).join(', ') || 'Ninguém informado'
    case 'links':
      return Object.values(church.socialMedia || {}).filter(Boolean).join(', ') || 'Nenhum link informado'
    case 'nome':
      return [church.name, church.jurisdiction?.name].filter(Boolean).join(', ')
    default:
      return ''
  }
}
