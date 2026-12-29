/** Sem acento, minúsculas e só letras e números, para comparar textos digitados. */
export function normalize(text: unknown): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export const slugify = (text: unknown) => normalize(text).replace(/ /g, '-')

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
