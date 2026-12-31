import { normalize } from '../../diretorio/lib/normalize'
import { languageName } from '../../diretorio/lib/quiz'
import { LANGUAGE_LABEL_OPTIONS } from './form'

/** Em que línguas a pessoa pode ter escrito o nome da língua, além da própria. */
const WRITTEN_IN = ['pt-BR', 'en', 'es', 'fr', 'de']
/** Apelidos que o navegador não conhece. */
const NICKNAMES: Record<string, string> = { mandarin: 'zh', mandarim: 'zh', cantonese: 'zh', farsi: 'fa', filipino: 'tl', creole: 'ht', crioulo: 'ht', welsh: 'cy' }
/** Palavras em volta dos nomes, que não dizem nada de novo. */
const FILLER = /\b(and|e|y|et|und|or|ou|o|also|tambem|only|so|somente|apenas|in|em|the|services?|cultos?|worship|languages?|idiomas?|linguas?)\b/g

let names: Array<[string, string]> | null = null
/** Nome normalizado e código, do nome maior para o menor: "american sign language" antes de "language". */
function languageNames(): Array<[string, string]> {
  if (names) return names
  const known = new Map(Object.entries(NICKNAMES))
  for (const { value } of LANGUAGE_LABEL_OPTIONS) {
    for (const written of [...WRITTEN_IN, value]) {
      const name = normalize(new Intl.DisplayNames([written], { type: 'language' }).of(value) ?? '')
      if (name && name !== value && !known.has(name)) known.set(name, value)
    }
    known.set(normalize(languageName(value, 'pt')), value)
  }
  names = [...known].sort(([a], [b]) => b.length - a.length)
  return names
}

/** "English and Spanish", "português e inglês", "en": os códigos, na ordem escrita, e o que não deu para entender. */
export function parseLanguages(text: string): { codes: string[], rest: string } {
  const code = text.trim()
  if (/^[a-z]{2,3}(-[A-Z][a-z]{3})?$/.test(code) && languageName(code, 'pt') !== code) return { codes: [code], rest: '' }
  let left = ` ${normalize(text)} `
  const found: Array<[number, string]> = []
  for (const [name, code] of languageNames()) {
    const at = left.indexOf(` ${name} `)
    if (at < 0) continue
    found.push([at, code])
    left = left.replaceAll(` ${name} `, ` ${' '.repeat(name.length)} `)
  }
  return { codes: [...new Set(found.sort(([a], [b]) => a - b).map(([, code]) => code))], rest: left.replace(FILLER, ' ').replace(/\s+/g, ' ').trim() }
}
