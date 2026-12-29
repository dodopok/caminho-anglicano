import type { Lang } from './types'

/**
 * Textos que a igreja escreveu e o banco guarda numa língua só: o nome de cada culto e a
 * apresentação dela. Aqui eles ganham a outra língua. O que não está aqui aparece como
 * foi escrito, e o teste `translate.test.ts` avisa quando uma ficha traz um nome novo.
 */
const key = (text: string) => text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()

/* ---------- do inglês e do espanhol para o português ---------- */

/** [nome em inglês, nome em português, gênero do que vem depois] */
const BASES: Array<[string, string, 'a' | 'o']> = [
  ['holy eucharist', 'Santa Eucaristia', 'a'],
  ['eucharist', 'Eucaristia', 'a'],
  ['holy communion', 'Santa Comunhão', 'a'],
  ['communion', 'Comunhão', 'a'],
  ['high mass', 'Missa solene', 'a'],
  ['low mass', 'Missa sem música', 'a'],
  ['mass', 'Missa', 'a'],
  ['evensong', 'Oração da Tarde cantada', 'a'],
  ['matins', 'Matinas', 'a'],
  ['morning prayer', 'Oração da Manhã', 'a'],
  ['evening prayer', 'Oração da Tarde', 'a'],
  ['prayer', 'Oração', 'a'],
  ['service', 'Culto', 'o'],
  ['worship', 'Culto', 'o'],
]
const STYLES: Record<string, (gender: 'a' | 'o') => string> = {
  choral: () => 'com coro',
  sung: (g) => `cantad${g}`,
  spoken: () => 'sem música',
  said: () => 'sem música',
  quiet: (g) => `tranquil${g}`,
  solemn: () => 'solene',
  contemplative: (g) => `contemplativ${g}`,
  healing: () => 'com oração por cura',
  family: () => 'em família',
  traditional: () => 'tradicional',
  contemporary: (g) => `contemporâne${g}`,
  outdoor: () => 'ao ar livre',
  informal: () => 'informal',
  celtic: () => 'celta',
  festival: (g) => `festiv${g}`,
  parish: () => 'da paróquia',
  intimate: (g) => `íntim${g}`,
  reflective: (g) => `meditativ${g}`,
  and: () => 'e',
}
const TO_PORTUGUESE: Record<string, string> = {
  liturgy: 'Liturgia',
  'divine liturgy': 'Divina Liturgia',
  compline: 'Oração da Noite',
  'noonday prayer': 'Oração do Meio-dia',
  'midday prayer': 'Oração do Meio-dia',
  matins: 'Matinas',
  vespers: 'Vésperas',
  evensong: 'Oração da Tarde cantada',
  'choral evensong': 'Oração da Tarde com coro',
  'choral matins': 'Matinas com coro',
  'morning worship': 'Culto da manhã',
  'evening worship': 'Culto da noite',
  'service of the word': 'Culto da Palavra',
  'café church': 'Culto em clima de café',
  'service times vary: see the calendar': 'O horário muda de semana para semana: veja a agenda da igreja',
  taizé: 'Taizé',
  "lord's supper": 'Ceia do Senhor',
  'online worship': 'Culto on-line',
  'worship in spanish': 'Culto em espanhol',
  'two sundays a month at 11:00. ask the church for the dates.': 'Dois domingos por mês, às 11h. Pergunte as datas à igreja.',
  'two sundays a month at 10:30. ask the church for the dates.': 'Dois domingos por mês, às 10h30. Pergunte as datas à igreja.',
  'the cathedral is being restored. check with the church where the service will be.': 'A catedral está em obras. Confirme com a igreja onde será o culto.',
  'morning service with bible study': 'Culto da manhã com estudo bíblico',
  'low mass with healing': 'Missa sem música, com oração por cura',
  'healing and holy eucharist': 'Santa Eucaristia com oração por cura',
  'healing and the holy eucharist': 'Santa Eucaristia com oração por cura',
  'holy communion or morning prayer': 'Santa Comunhão ou Oração da Manhã',
  'evening prayer and holy communion': 'Oração da Tarde e Santa Comunhão',
  'tiospaye wakan (native american service)': 'Tiospaye Wakan (culto indígena)',
  misa: 'Missa',
  'santa misa': 'Santa Missa',
  eucaristía: 'Eucaristia',
  'santa eucaristía': 'Santa Eucaristia',
  'culto en español': 'Culto em espanhol',
}

function toPortuguese(label: string): string | undefined {
  // "BCP", na Inglaterra, é o Livro de Oração Comum de 1662.
  const [, name = '', rite, bcp] = /^(.*?)(?:, rite (i{1,2})|, (bcp))?$/.exec(key(label)) ?? []
  const withRite = (text: string) => (rite ? `${text}, Rito ${rite.toUpperCase()}` : bcp ? `${text}, LOC de 1662` : text)
  if (TO_PORTUGUESE[name]) return withRite(TO_PORTUGUESE[name])
  const base = BASES.find(([english]) => name === english || name.endsWith(` ${english}`))
  if (!base) return undefined
  const [english, portuguese, gender] = base
  const styles = name.slice(0, -english.length).trim().split(' ').filter(Boolean)
  if (styles.some((style) => !STYLES[style]) || styles.at(-1) === 'and') return undefined
  return withRite([portuguese, ...styles.map((style) => STYLES[style]!(gender))].join(' '))
}

/* ---------- do português e do espanhol para o inglês ---------- */

const TO_ENGLISH: Record<string, string> = {
  culto: 'Service',
  'culto eucarístico': 'Holy Eucharist',
  'celebração eucarística': 'Holy Eucharist',
  'culto de oração': 'Prayer service',
  'culto de discipulado': 'Discipleship service',
  'culto na presença': '“Na Presença” service',
  oração: 'Prayer',
  'oração da manhã': 'Morning Prayer',
  'oração da tarde': 'Evening Prayer',
  'oração, adoração e comunhão': 'Prayer, worship and fellowship',
  'grupo de oração': 'Prayer group',
  'estudo bíblico': 'Bible study',
  'estudo bíblico e oração': 'Bible study and prayer',
  'estudo bíblico, louvor e oração': 'Bible study, praise and prayer',
  'círculos bíblicos temáticos': 'Themed Bible circles',
  ebd: 'Sunday school',
  'escola bíblica dominical': 'Sunday school',
  'escola de educação cristã': 'Christian education classes',
  'bênção da saúde': 'Healing service',
  'benção da saúde': 'Healing service',
  células: 'Home groups',
  'célula de adultos': 'Adult home group',
  'célula ester': 'Ester home group',
  'célula one': 'One home group',
  'pequenos grupos': 'Small groups',
  'one teen (adolescentes)': 'One Teen (teenagers)',
  'one (18 anos ou mais)': 'One (18 and over)',
  'on-line': 'Online',
  'presencial e on-line': 'In person and online',
  'nas casas dos membros': 'In members’ homes',
  'a comunidade se reúne nas casas. combine antes de ir.': 'The community meets in homes. Get in touch before you go.',
  'celebrações no 2º e no 4º domingo do mês': 'Services on the 2nd and 4th Sundays of the month',
  'celebrações a cada quinze dias, presenciais e on-line; confirme data e local antes de ir.':
    'Services every two weeks, in person and online. Check the date and place before you go.',
  'oração da tarde no último sábado do mês. a página não diz a hora: confirme antes de ir.':
    'Evening Prayer on the last Saturday of the month. The page does not give the time: check before you go.',
  'santa comunhão uma vez por mês. confirme a data e o local com a capelania anglicana de lisboa.':
    'Holy Communion once a month. Check the date and place with the Anglican chaplaincy in Lisbon.',
  'sem horário definido por enquanto': 'No set time for now',
  'entrar em contato.': 'Get in touch.',
  'entrar em contato via whatsapp': 'Get in touch on WhatsApp',
  misa: 'Mass',
  'santa misa': 'Holy Mass',
  eucaristía: 'Eucharist',
  'santa eucaristía': 'Holy Eucharist',
  'culto en español': 'Worship in Spanish',
}

/** O nome de um culto na língua da página, ou como está no banco quando não sabemos traduzir. */
export function serviceName<Label extends string | undefined>(label: Label, lang: Lang): Label | string {
  if (!label) return label
  return (lang === 'pt' ? toPortuguese(label) : TO_ENGLISH[key(label)]) ?? label
}

/** Este nome de culto aparece bem nas duas línguas? Número de telefone não precisa de tradução. */
export const isTranslated = (label: string) => /^[\d\s()+-]+$/.test(label) || Boolean(TO_ENGLISH[key(label)] ?? toPortuguese(label))

/* ---------- a função de cada pessoa do clero ---------- */

const ROLES: Record<string, string> = {
  rector: 'reitor(a)',
  vicar: 'vigário(a)',
  pastor: 'pastor(a)',
  dean: 'deão ou deã',
  provost: 'preboste',
  'priest-in-charge': 'responsável pela paróquia',
  'priest in-charge': 'responsável pela paróquia',
  'senior pastor': 'pastor(a) titular',
  'lead pastor': 'pastor(a) titular',
  // Canadá
  incumbent: 'responsável pela paróquia',
  // Inglaterra
  'team rector': 'reitor(a) da equipe',
  'team vicar': 'vigário(a) da equipe',
  'team minister': 'ministro(a) da equipe',
  'team priest': 'presbítero(a) da equipe',
  'team curate': 'coadjutor(a) da equipe',
  'parish priest': 'pároco(a)',
  'parish vicar': 'vigário(a)',
  'associate minister': 'ministro(a) associado(a)',
  'assistant minister': 'ministro(a) auxiliar',
  'senior minister': 'ministro(a) principal',
  'associate vicar': 'vigário(a) associado(a)',
  'assistant curate': 'coadjutor(a)',
  'benefice rector': 'reitor(a)',
  'area rector': 'reitor(a)',
  'resident minister': 'ministro(a) residente',
  'benefice priest': 'presbítero(a)',
  'parish minister': 'ministro(a) da paróquia',
  'area dean': 'deão ou deã da área',
  priest: 'presbítero(a)',
  deacon: 'diácono(a)',
  'deacon-in-charge': 'diácono(a) responsável',
  'bishop-in-charge': 'bispo(a) responsável',
  'associate priest': 'presbítero(a) associado(a)',
  'assistant priest': 'presbítero(a) auxiliar',
  'associate rector': 'reitor(a) associado(a)',
  curate: 'coadjutor(a)',
  chaplain: 'capelão ou capelã',
  // Chile
  'lay minister': 'ministro(a) leigo(a)',
  'assistant pastor': 'pastor(a) auxiliar',
  'pastoral assistant': 'auxiliar pastoral',
  // Portugal
  'associate chaplain': 'capelão ou capelã auxiliar',
  'licensed lay minister': 'ministério leigo licenciado',
  'mission coordinator': 'coordenação da missão',
  'pastoral support': 'apoio pastoral',
  missioner: 'missionário(a)',
  minister: 'ministro(a)',
  'team leader': 'líder da equipe',
  'pastoral team': 'equipe pastoral',
  'rector and dean': 'reitor(a) e deão ou deã',
  'incumbent and dean': 'responsável pela paróquia e deão ou deã',
  'dean and rector': 'deão ou deã e reitor(a)',
  'rector and pastor': 'reitor(a) e pastor(a)',
}
const ROLE_STYLES: Array<[RegExp, string]> = [
  [/^(interim|acting) /, ' (interino/a)'],
  [/^founding /, ' (fundação da igreja)'],
]

function roleInPortuguese(role: string): string | undefined {
  const style = ROLE_STYLES.find(([pattern]) => pattern.test(key(role)))
  const base = ROLES[style ? key(role).replace(style[0], '') : key(role)]
  return base && base + (style?.[1] ?? '')
}

/** "The Rev. Ana Lima, Rector": o nome fica como a igreja escreve; a função, na língua da página. */
export function clergyName(entry: string, lang: Lang): string {
  const [, name, role] = /^(.+), ([^,]+)$/.exec(entry) ?? []
  const translated = lang === 'pt' && role ? roleInPortuguese(role) : undefined
  return translated ? `${name}, ${translated}` : entry
}

/** O clero numa linha só; com função no meio, ponto e vírgula separa as pessoas. */
export const clergyLine = (clergy: string[], lang: Lang) =>
  clergy.map((person) => clergyName(person, lang)).join(clergy.some((person) => person.includes(', ')) ? '; ' : ', ')

/* ---------- a apresentação que a igreja escreveu ---------- */

/** Pelo texto inteiro: se a igreja reescrever, volta a valer o que ela escreveu. */
const DESCRIPTIONS: Array<[string, string]> = [
  ['UM FAROL DE ESPERANÇA A TODOS QUE QUEREM UM ABRIGO E RECOMEÇO', 'A beacon of hope to all who want shelter and a new start'],
  ['Ser família é bom demais', 'Being family is so good'],
  [
    'Igreja Episcopal em Jaboatão dos Guararapes. Ministério Mulheres Restauradas (mensal).',
    'Episcopal church in Jaboatão dos Guararapes. Restored Women ministry (monthly).',
  ],
  ['Igreja Episcopal em Jaboatão dos Guararapes.', 'Episcopal church in Jaboatão dos Guararapes.'],
  ['Igreja Episcopal em Mogi das Cruzes.', 'Episcopal church in Mogi das Cruzes.'],
  ['Igreja Episcopal em Paulista. Ministério Mulheres (mensal).', 'Episcopal church in Paulista. Women’s ministry (monthly).'],
  ['Igreja Episcopal em Crato.', 'Episcopal church in Crato.'],
  [
    'Missão em implantação. Atualmente culto de discipulado semanal em uma casa de recuperação.',
    'A mission being planted. For now, a weekly discipleship service in a recovery house.',
  ],
  [
    'Igreja Anglicana que vai de High (Alta) até Low Church (Baixa Igreja). A abordagem adotada neste contexto eclesial local (Colorado do Oeste) é Low Church (Evangelical), porém, com ênfase nos sacramentos, nos ritos, na oração e na pregação da Palavra.',
    'An Anglican church that ranges from high to low church. The approach here in Colorado do Oeste is low church (evangelical), with an emphasis on the sacraments, the rites, prayer and the preaching of the Word.',
  ],
  [
    'Somos uma igreja independente, mantendo a tradição anglicana. A WAC, antiga Igreja Ortodoxa Africana, deriva sua apostolicidade do Patriarcado Ortodoxo Siríaco Ortodoxo. A Missão adota visão Low Church (Igreja Baixa), sendo a única instituição anglicana no Cone Sul Rondoniense.',
    'We are an independent church that keeps the Anglican tradition. The WAC, formerly the African Orthodox Church, derives its apostolic succession from the Syriac Orthodox Patriarchate. The mission takes a low church view and is the only Anglican institution in the southern cone of Rondônia.',
  ],
  [
    'A Igreja Última Aliança, fundada em 2009, é uma comunidade cristã de essência evangélica, com espiritualidade carismática, episcopado histórico e profunda reverência às Escrituras Saqradas. Somos uma igreja que une identidade histórica, ensino sólido e fervor espiritual, valorizando a santidade, a maturidade cristã e o crescimento consistente. Cremos na autoridade absoluta da Bíblia como Palavra de Deus e na centralidade de Jesus Cristo como único Senhor e Salvador. Nossa missão é formar discípulos firmes na Palavra, cheios do Espírito Santo e comprometidos com uma fé viva, equilibrada e transformadora.',
    'Igreja Última Aliança, founded in 2009, is a Christian community that is evangelical at heart, with charismatic spirituality, the historic episcopate and deep reverence for Holy Scripture. We are a church that brings together historic identity, solid teaching and spiritual fervour, and that values holiness, Christian maturity and steady growth. We believe in the absolute authority of the Bible as the Word of God and in the centrality of Jesus Christ as the only Lord and Saviour. Our mission is to form disciples who are firm in the Word, filled with the Holy Spirit and committed to a living, balanced and transforming faith.',
  ],
  ['Sacramental, litúrgica e carioca', 'Sacramental, liturgical and very much from Rio'],
  ['Catedral Anglicana Âncora em Vitória - ES', 'Âncora Anglican Cathedral in Vitória, Espírito Santo'],
]
const ENGLISH_DESCRIPTIONS = new Map(DESCRIPTIONS.map(([written, english]) => [key(written), english]))

/** Língua em que as igrejas de um país escrevem e cultuam: português no Brasil e em Portugal, espanhol em Porto Rico e na América hispânica, inglês nos demais. */
const SPANISH = new Set('PR AR BO CL CO CR CU DO EC ES GQ GT HN MX NI PA PE PY SV UY VE'.split(' '))
export const writtenLanguage = (country: string): Lang | 'es' => (['BR', 'PT'].includes(country) ? 'pt' : SPANISH.has(country) ? 'es' : 'en')

/** O texto da igreja na língua da página; `original` diz que ele ficou na língua dela. */
export function descriptionIn(text: string, lang: Lang, writtenIn: Lang | 'es'): { text: string; translated: boolean; original: boolean } {
  const english = lang === 'en' ? ENGLISH_DESCRIPTIONS.get(key(text)) : undefined
  // Só símbolos, sem palavras: serve para qualquer língua.
  const wordless = !/\p{L}{2}/u.test(text)
  return { text: english ?? text, translated: Boolean(english), original: !english && !wordless && lang !== writtenIn }
}
