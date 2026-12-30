export interface SubmissionNotice {
  /** Igreja de que se fala, ou o assunto do aviso */
  subject: string
  /** O que está errado, quando a pessoa apontou um campo */
  field?: string
  /** Página do site onde está o erro */
  url?: string
}

/**
 * A fila de submissões em lote também recebe avisos de erro ("Está errado?") e, antes
 * deles, o antigo formulário de feedback. Os dois são texto que começa com "TIPO:", não
 * uma lista de igrejas para criar. Devolve null quando a submissão é mesmo uma lista.
 */
export function parseSubmissionNotice(bulkData: string | null | undefined): SubmissionNotice | null {
  if (!bulkData?.startsWith('TIPO: ')) return null

  // Só o cabeçalho: o que a pessoa escreveu vem depois e não pode se passar por campo
  const header = bulkData.split('O que a pessoa escreveu:')[0]
  const read = (label: string) => header.match(new RegExp(`^${label}: (.+)$`, 'm'))?.[1].trim()
  const url = read('Página')

  return {
    subject: read('Igreja') || (read('Sobre') ? 'O site em geral' : 'Mensagem de visitante'),
    field: read('O que está errado'),
    url: /^https:\/\/(caminhoanglicano\.com\.br|findanglican\.com)\//.test(url ?? '') ? url : undefined
  }
}
