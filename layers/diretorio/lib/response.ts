import type { PageData } from './page'
import type { Lang } from './types'

/** Resposta de `/api/diretorio/pagina/{idioma}/{caminho}`. */
export type PageResponse =
  | { redirect: string }
  | {
      page: PageData
      /** Endereço certo desta página em cada idioma. */
      paths: Record<Lang, string>
    }
