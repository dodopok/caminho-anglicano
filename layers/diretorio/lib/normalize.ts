/** Sem acento e em minúsculas. */
const plain = (text: unknown) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const words = (text: string) => text.replace(/[^a-z0-9]+/g, ' ').trim()

/** Só letras e números, para comparar textos digitados: "Saint Marks" acha "St. Mark's". */
export const normalize = (text: unknown): string =>
  words(plain(text).replace(/['’]s\b/g, 's'))
    .replace(/\bsaint\b/g, 'st')
    .replace(/\bmount\b/g, 'mt')

export const slugify = (text: unknown) => words(plain(text)).replace(/ /g, '-')

/** Cada palavra escrita começa alguma palavra do texto. Os dois já normalizados. */
export function hasWords(text: string, typed: string): boolean {
  const padded = ` ${text}`
  return typed.split(' ').every((word) => padded.includes(` ${word}`))
}

export const capitalize = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text)

/** Nomes digitados em caixa alta no painel viram maiúsculas e minúsculas. */
export function softenCaps(name: string): string {
  if (!/\p{Lu}{4}/u.test(name)) return name
  return name
    .split(' ')
    .map((word, index) => {
      if (word.length < 4 && index > 0 && /^(d[aeo]s?|e|n[ao]s?|em)$/i.test(word)) return word.toLowerCase()
      // Siglas soltas no meio de um nome normal ("Ponto Missionário ADEFI") ficam como estão.
      if (word !== word.toUpperCase() || (name !== name.toUpperCase() && !/^(IGREJA|ANGLICANA|PARÓQUIA|MISSÃO|EM|DE|DO|DA|\p{L}{6,})$/u.test(word))) return word
      return word.toLowerCase().replace(/(^|[("“-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
    })
    .join(' ')
}

/** Separa a parte do nome que a pessoa digitou, para destacar: [antes, trecho, depois]. */
export function splitMatch(label: string, typed: string): [string, string, string] {
  const key = normalize(typed)
  const letters = [...label.normalize('NFC')]
  const plain = letters.map((letter) =>
    letter
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase(),
  )
  if (!key || plain.some((letter) => letter.length !== 1)) return [label, '', '']
  const text = plain.join('')
  const start = text.startsWith(key) ? 0 : text.indexOf(` ${key}`) + 1
  if (!start && !text.startsWith(key)) return [label, '', '']
  return [letters.slice(0, start).join(''), letters.slice(start, start + key.length).join(''), letters.slice(start + key.length).join('')]
}

/** O mesmo objeto, sem uma das chaves. */
export const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([name]) => name !== key))
