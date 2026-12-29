import type { Directory } from './directory'
import type { Lang, PrayerBook } from './types'

/** Ofício do Ordo que combina com a hora da pessoa. */
export type Office = 'morning' | 'evening' | 'compline'

export function officeAt(hour: number, book: PrayerBook): Office {
  if (hour >= 3 && hour < 12) return 'morning'
  return (hour >= 20 || hour < 3) && book.compline ? 'compline' : 'evening'
}

/** 0 = o livro da própria jurisdição; 1 = o mais usado no país; 2 = o Ordo ainda não tem o desta igreja. */
export type BookFit = 0 | 1 | 2

/** O livro que a própria igreja diz usar (`books`) vale mais que o da jurisdição. */
export function bookFor(directory: Directory, organizationSlug?: string, books: string[] = []): { book: PrayerBook; fit: BookFit } | null {
  const organization = organizationSlug ? directory.organizations.get(organizationSlug) : undefined
  const own = [...books, ...(organization?.books ?? [])].map((code) => directory.books.get(code)).find(Boolean)
  if (own) return { book: own, fit: 0 }
  const usual = countryBooks(directory)[0]
  return usual ? { book: usual, fit: organization?.ownBook ? 2 : 1 } : null
}

export const countryBooks = (directory: Directory): PrayerBook[] => {
  const listed = (directory.country.books ?? []).flatMap((code) => directory.books.get(code) ?? [])
  return listed.length ? listed : [...directory.books.values()]
}

export function bookName(book: PrayerBook, lang: Lang): string {
  const name = book.names[lang]
  return book.year && !name.includes(String(book.year)) ? `${name}, ${book.year}` : name
}

const track = (medium: string, countryCode: string) => `utm_source=caminhoanglicano&utm_medium=${medium}&utm_campaign=${countryCode.toLowerCase()}`

/** Cada convite leva de que tela e de que país veio, para medir o que funciona. */
export const officeUrl = (book: PrayerBook, office: Office, lang: Lang, medium: string, countryCode: string) =>
  `${lang === 'en' ? `https://web.daily-office.app/en/prayer-books/${book.code}/office/` : `https://web.oficio.app/livros-de-oracao/${book.code}/oficio/`}${office}?${track(medium, countryCode)}`

export const aboutOrdoUrl = (lang: Lang, medium: string, countryCode: string) =>
  `${lang === 'en' ? 'https://www.daily-office.app/en' : 'https://www.oficio.app/'}?${track(medium, countryCode)}`

/** O app nas lojas. A App Store não aceita a origem no link; o Google Play aceita. */
export const storeUrls = (lang: Lang, medium: string, countryCode: string) => ({
  ios: `https://apps.apple.com/${lang === 'en' ? '' : 'br/'}app/id6756016908`,
  android: `https://play.google.com/store/apps/details?id=br.com.caminhoanglicano.ordo&referrer=${encodeURIComponent(track(medium, countryCode))}`,
})

/** Como a oração desta hora começa no livro; `null` quando ainda não temos o texto. */
export function versesOf(book: PrayerBook, office: Office) {
  const lines = book[office] ?? (office === 'evening' && book.language !== 'en' ? book.morning : undefined)
  return Array.isArray(lines) ? { first: lines[0], second: lines[1], unison: Boolean(book.unison) || office === 'compline' } : null
}
