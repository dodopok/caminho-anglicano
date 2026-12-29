import type { Organization } from './types'

/**
 * Logos das jurisdições, em `public/diretorio/logos/<slug>.webp`. De onde veio cada um
 * está em `data/logos.json`. Servem só para reconhecer a igreja: são dela, não nossos.
 */
export const LOGOS: ReadonlySet<string> = new Set([])

/** Enquanto não temos o logo: a sigla, ou as iniciais do nome. */
export function monogram({ acronym, names }: Pick<Organization, 'acronym' | 'names'>): string {
  if (acronym) return acronym
  const initials = names.en.replace(/\(.*?\)/g, '').match(/\b[A-Z]/g) ?? []
  return initials.slice(0, 4).join('')
}
