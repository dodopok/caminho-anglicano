import type { Lang } from './types'

/**
 * As línguas do site. Para acrescentar outra: uma linha aqui, os endereços em `routes.ts`, os
 * textos em `text/` e `info/`, e o nome de cada coisa em `data/` (docs/DIRETORIO.md).
 */
export const LANGUAGES = ['pt', 'en', 'es'] as const satisfies Lang[]

export const isLang = (value: unknown): value is Lang => (LANGUAGES as readonly unknown[]).includes(value)

interface Language {
  /** O nome dela, nela mesma. */
  name: string
  /** Para `lang`, `hreflang` e os números. */
  tag: string
  /** Datas em inglês dizem o dia antes do mês, que se lê igual nos dois lados do Atlântico. */
  dates: string
  openGraph: string
  /** Convite para trocar de língua, escrito na língua de quem vai lê-lo. */
  invitation: string
}

export const LANGUAGE: Record<Lang, Language> = {
  pt: { name: 'Português', tag: 'pt-BR', dates: 'pt-BR', openGraph: 'pt_BR', invitation: 'Ver esta página em português' },
  en: { name: 'English', tag: 'en', dates: 'en-GB', openGraph: 'en_GB', invitation: 'See this page in English' },
  es: { name: 'Español', tag: 'es', dates: 'es', openGraph: 'es_ES', invitation: 'Ver esta página en español' },
}

/** Um valor para cada língua. */
export const eachLanguage = <T>(value: (lang: Lang) => T): Record<Lang, T> => ({ pt: value('pt'), en: value('en'), es: value('es') })

/** "12.345" em português e espanhol, "12,345" em inglês. O espanhol só separa a partir de 10.000. */
export const formatNumber = (value: number, lang: Lang) => value.toLocaleString(LANGUAGE[lang].tag)

/** Os endereços de cada língua: duas podem morar no mesmo domínio. */
export type Sites = Record<Lang, string>
export const sameSite = (sites: Sites, one: Lang, other: Lang) => sites[one] === sites[other]
/** Todas no mesmo domínio: só na produção cada uma vai para o seu. */
export const oneSite = (sites: Sites) => new Set(Object.values(sites)).size === 1

/**
 * O que o painel ou uma carga antiga gravou sem espanhol usa o nome em inglês, ou o português
 * no Brasil: nome próprio quase sempre é igual, e a página nunca fica com um buraco.
 */
export function fillSpanish<T>(value: T, from: 'pt' | 'en'): T {
  if (Array.isArray(value)) return value.map((entry) => fillSpanish(entry, from)) as T
  if (!value || typeof value !== 'object') return value
  const entries = Object.entries(value).map(([key, entry]) => [key, fillSpanish(entry, from)])
  const filled = Object.fromEntries(entries)
  if ('pt' in filled && 'en' in filled && filled.es == null) filled.es = filled[from] ?? filled.en ?? filled.pt
  return filled
}

/** Para as frases curtas de `about.ts` e `seo.ts`: as três formas lado a lado, e sai a da página. */
export const sayIn =
  (lang: Lang) =>
  (pt: string, en: string, es: string): string =>
    ({ pt, en, es })[lang]
