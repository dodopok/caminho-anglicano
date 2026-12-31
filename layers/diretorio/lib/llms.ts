import { CONTACT } from './info/contact'
import { INFO_UPDATED } from './info'
import { globalPaths, INFO_VIEWS, pathFor } from './routes'
import { en as t } from './text/en'
import type { CountrySummary, Lang } from './types'

/** `/llms.txt`: o que o site tem e onde, para assistentes de IA (llmstxt.org). Em inglês, com o endereço em português e em espanhol ao lado. */
export function renderLlms(countries: CountrySummary[], sites: Record<Lang, string>): string {
  const url = (country: CountrySummary, lang: Lang, view: 'home' | 'quiz' | 'organizations' | 'add' = 'home') => sites[lang] + pathFor({ view }, country, lang)
  const by = (coverage: number) => countries.filter((country) => country.coverage === coverage)
  const churches = by(3).sort((a, b) => (b.churches ?? 0) - (a.churches ?? 0))
  const total = churches.reduce((sum, country) => sum + (country.churches ?? 0), 0)
  const names = (list: CountrySummary[]) => new Intl.ListFormat('en').format(list.map((country) => country.names.en))
  const line = (country: CountrySummary, detail: string) =>
    `- [${country.names.en}](${url(country, 'en')}): ${detail}. [In Portuguese](${url(country, 'pt')}), [in Spanish](${url(country, 'es')})`
  const home = countries.find((country) => country.code === 'US')
  return [
    '# Find Anglican',
    '',
    `> Free worldwide directory of Anglican and Episcopal churches: ${total.toLocaleString('en')} churches in ${names(churches)}, with address, service times, contact details and diocese, plus dioceses or the national church for ${countries.length - churches.length} other countries and territories. In English and Spanish (Find Anglican) and Portuguese (Caminho Anglicano).`,
    '',
    'Every city, state, diocese, church body and church has its own page, with structured data. The directory covers churches in the Anglican Communion and Anglican churches outside it, and does not recommend one above another. Each entry says where its information came from. Details can be wrong or out of date: check with the church before travelling.',
    '',
    '## Countries with every church listed',
    '',
    ...churches.map((country) => line(country, `${t.common.churches(country.churches ?? 0)}, by city, state, diocese and church body`)),
    '',
    '## Countries listed by diocese',
    '',
    ...by(2).map((country) => line(country, t.common.dioceses(country.dioceses ?? 0))),
    '',
    ...(home
      ? [
          '## Tools',
          '',
          `- [Which Anglican church is for me?](${url(home, 'en', 'quiz')}): a short quiz on worship, emphasis, tradition, ordination and marriage. [In Portuguese](${sites.pt}/igrejas/questionario), [in Spanish](${sites.es}/iglesias/test)`,
          `- [Church bodies compared](${url(home, 'en', 'organizations')}): what each one teaches on ordination and marriage, with sources`,
          `- [Add a church](${url(home, 'en', 'add')})`,
          '',
        ]
      : []),
    '## About the data',
    '',
    ...INFO_VIEWS.map((view) => `- [${t.info.pages[view].title}](${sites.en}${globalPaths(view).en})`),
    `- Corrections and questions: ${CONTACT.email}`,
    `- [All pages](${sites.pt}/sitemap-diretorio.xml)`,
    '',
    `Last reviewed: ${INFO_UPDATED}`,
    '',
    '## Optional',
    '',
    ...by(1).map((country) => line(country, 'the national church and how to reach it')),
    '',
  ].join('\n')
}
