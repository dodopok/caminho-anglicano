import type { Directory, Item } from './directory'
import type { Text } from './text'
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
  // O mesmo livro na língua do país, quando ela vem antes: em Porto Rico, o da Igreja Episcopal em espanhol.
  const sister = own && !books.includes(own.code) && countryBooks(directory).find((book) => sameBook(book, own))
  if (own) return { book: sister || (books.includes(own.code) ? own : inPageLanguage(own, directory)), fit: 0 }
  const usual = countryBooks(directory)[0]
  return usual ? { book: inPageLanguage(usual, directory), fit: organization?.ownBook ? 2 : 1 } : null
}

/** Na página em espanhol, o mesmo livro em espanhol, quando o Ordo o tem: o da Igreja Episcopal e o da ACNA. */
const inPageLanguage = (book: PrayerBook, { books, lang }: Directory) =>
  (lang === 'es' && [...books.values()].find((other) => other.language === lang && sameBook(other, book))) || book

/** A jurisdição com mais igrejas entre estas: é o livro dela que o convite de uma cidade ou estado abre. */
export function mainOrganization(items: Item[]): string | undefined {
  const count = new Map<string, number>()
  for (const { organization } of items) count.set(organization, (count.get(organization) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** Na página em espanhol, os livros em espanhol vêm antes: na Espanha e nos Estados Unidos há nas duas línguas. */
export const countryBooks = (directory: Directory): PrayerBook[] => {
  const listed = (directory.country.books ?? []).flatMap((code) => directory.books.get(code) ?? [])
  const books = listed.length ? listed : [...directory.books.values()]
  const inSpanish = (book: PrayerBook) => Number(book.language === 'es')
  return directory.lang === 'es' ? [...books].sort((a, b) => inSpanish(b) - inSpanish(a)) : books
}

const sameBook = (one: PrayerBook, other: PrayerBook) => one.year === other.year && one.names.en === other.names.en

/** Livros para escolher: o que vem em mais de uma língua diz qual é. */
export function bookChoice(book: PrayerBook, books: PrayerBook[], lang: Lang, t: Pick<Text, 'ordo'>): string {
  const repeated = books.some((other) => other !== book && sameBook(other, book))
  return [bookName(book, lang), repeated && t.ordo.languages[book.language]].filter(Boolean).join(', ')
}

export function bookName(book: PrayerBook, lang: Lang): string {
  const name = book.names[lang]
  return book.year && !name.includes(String(book.year)) ? `${name}, ${book.year}` : name
}

const track = (medium: string, countryCode: string) => `utm_source=caminhoanglicano&utm_medium=${medium}&utm_campaign=${countryCode.toLowerCase()}`

const OFFICES: Record<Lang, (code: string) => string> = {
  pt: (code) => `https://web.oficio.app/livros-de-oracao/${code}/oficio/`,
  en: (code) => `https://web.daily-office.app/en/prayer-books/${code}/office/`,
  es: (code) => `https://web.oficio.app/es/libros-de-oracion/${code}/oficio/`,
}
const ABOUT: Record<Lang, string> = { pt: 'https://www.oficio.app/', en: 'https://www.daily-office.app/en', es: 'https://www.oficio.app/es' }

/** Cada convite leva de que tela e de que país veio, para medir o que funciona. */
export const officeUrl = (book: PrayerBook, office: Office, lang: Lang, medium: string, countryCode: string) =>
  `${OFFICES[lang](book.code)}${office}?${track(medium, countryCode)}`

export const aboutOrdoUrl = (lang: Lang, medium: string, countryCode: string) => `${ABOUT[lang]}?${track(medium, countryCode)}`

/**
 * O app nas lojas. O Google Play recebe a origem no link; a App Store só aceita com o código da conta
 * (o `pt` de um link de campanha da App Store Connect), que ainda não temos.
 */
export const storeUrls = (lang: Lang, medium: string, countryCode: string) => ({
  ios: `https://apps.apple.com/${lang === 'pt' ? 'br/' : ''}app/id6756016908`,
  android: `https://play.google.com/store/apps/details?id=br.com.caminhoanglicano.ordo&referrer=${encodeURIComponent(track(medium, countryCode))}`,
})

/** Como a oração desta hora começa no livro; `null` quando ainda não temos o texto. */
export function versesOf(book: PrayerBook, office: Office) {
  const lines = book[office] ?? (office === 'evening' && book.language !== 'en' ? book.morning : undefined)
  return Array.isArray(lines) ? { first: lines[0], second: lines[1], unison: Boolean(book.unison) || office === 'compline' } : null
}
