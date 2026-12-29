import type { Organization } from './types'

/**
 * Logos das jurisdições, em `public/diretorio/logos/<slug>.webp`. De onde veio cada um
 * está em `data/logos.json`. Servem só para reconhecer a igreja: são dela, não nossos.
 */
export const LOGOS: ReadonlySet<string> = new Set([
  'aca',
  'acanzp',
  'acc',
  'acna',
  'anglican-catholic-church',
  'anglican-church-of-bermuda',
  'anglican-church-of-kenya',
  'anglican-church-of-tanzania',
  'anglican-province-of-christ-the-king',
  'anic',
  'ccaanz',
  'church-of-nigeria',
  'church-of-uganda',
  'ciw',
  'cofe',
  'diocese-in-europe-church-of-england',
  'episcopal-anglican-province-of-alexandria',
  'episcopal-church-in-jerusalem-and-the-middle-east',
  'episcopal-missionary-church',
  'holy-catholic-church-anglican-rite',
  'iab',
  'iaeb',
  'iarb',
  'iceb',
  'ieab',
  'iecb',
  'ieub',
  'ilcae',
  'inclusive-church',
  'orthodox-anglican-church',
  'reb',
  'sec',
  'spanish-reformed-episcopal-church-and-diocese-in-europe-chaplaincies',
  'tac',
  'tec',
  'united-episcopal-church',
])

/** Enquanto não temos o logo: a sigla, ou as iniciais do nome. */
export function monogram({ acronym, names }: Pick<Organization, 'acronym' | 'names'>): string {
  if (acronym) return acronym
  const initials = names.en.replace(/\(.*?\)/g, '').match(/\b[A-Z]/g) ?? []
  return initials.slice(0, 4).join('')
}
