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
  // Escócia
  'all age worship': 'Culto para todas as idades',
  'all age morning service': 'Culto da manhã para todas as idades',
  'alternative worship': 'Culto alternativo',
  'bible and prayer': 'Bíblia e oração',
  'café church with informal holy communion': 'Culto em clima de café, com Santa Comunhão informal',
  'communion from the reserved sacrament': 'Comunhão com o sacramento reservado',
  'compline and prayers for healing': 'Oração da Noite e orações por cura',
  'compline mass': 'Missa com Oração da Noite',
  'evening service': 'Culto da noite',
  'family eucharist or service of the word': 'Eucaristia em família ou Culto da Palavra',
  gathering: 'Encontro',
  'high mass or sung mass': 'Missa solene ou cantada',
  'holy communion or evensong': 'Santa Comunhão ou Oração da Tarde cantada',
  'holy communion or matins': 'Santa Comunhão ou Matinas',
  'holy communion or service of the word': 'Santa Comunhão ou Culto da Palavra',
  'holy eucharist or lay-led service': 'Santa Eucaristia ou culto conduzido por leigos',
  'holy hour': 'Hora Santa',
  'matins and holy communion': 'Matinas e Santa Comunhão',
  'messy church': 'Messy Church (culto para famílias)',
  'morning praise': 'Louvor da manhã',
  'morning prayer and holy communion': 'Oração da Manhã e Santa Comunhão',
  'morning service': 'Culto da manhã',
  'night prayer and meditation': 'Oração da Noite e meditação',
  prayers: 'Orações',
  'rosary mass': 'Missa com o rosário',
  'solemn mass and benediction': 'Missa solene e Bênção do Santíssimo',
  'taizé eucharist': 'Eucaristia no estilo de Taizé',
  'taizé prayer': 'Oração de Taizé',
  'worship and holy communion': 'Culto com Santa Comunhão',
  'check the date and time with the church before you go.': 'Confirme a data e a hora com a igreja antes de ir.',
  'services are irregular and advertised locally.': 'Os cultos não têm data fixa e são anunciados na região.',
  'no services at the moment.': 'Sem cultos no momento.',
  'no service in january.': 'Não há culto em janeiro.',
  'the service is held in the church of scotland building.': 'O culto é no templo da Igreja da Escócia.',
  "the congregation worships at st serf's, shettleston.": 'A comunidade se reúne em St Serf’s, em Shettleston.',
  'the 10.30am service is held at balerno high school.': 'O culto das 10h30 é na Balerno High School.',
  'services are being held at the inverkeithing civic centre, 10 queen street.': 'Os cultos estão sendo no Inverkeithing Civic Centre, na 10 Queen Street.',
  'communion on the 3rd sunday and all age praise on the last sunday of the month, also at 10.30am.':
    'Comunhão no 3º domingo e louvor para todas as idades no último domingo do mês, também às 10h30.',
  "on the 5th sunday of the month the churches of the group worship together. check the church's website for the place and time.":
    'No 5º domingo do mês as igrejas do grupo cultuam juntas. Veja o lugar e a hora no site da igreja.',
  "on the 5th sunday of the month the service changes. check the church's website.": 'No 5º domingo do mês o culto muda. Veja no site da igreja.',
  "on the 5th sunday of the month the service alternates with st ninian's, castle douglas.":
    'No 5º domingo do mês o culto alterna com St Ninian’s, em Castle Douglas.',
  'on the 5th sunday of the month there is a joint service with the church of scotland.': 'No 5º domingo do mês o culto é junto com a Igreja da Escócia.',
  "two services a month, usually on a tuesday or a sunday. the church's facebook page gives the dates.":
    'Dois cultos por mês, em geral numa terça ou num domingo. As datas estão no Facebook da igreja.',
  "in winter the services are combined with st laurence, laurencekirk. the church's facebook page gives the times.":
    'No inverno os cultos são junto com St Laurence, em Laurencekirk. Os horários estão no Facebook da igreja.',
  'morning worship on the 2nd sunday of the month, at 10.15am or 2pm. check the time with the church before you go.':
    'Culto no 2º domingo do mês, às 10h15 ou às 14h. Confirme a hora com a igreja antes de ir.',
  'from april to october there is also a eucharist on the 1st sunday of the month at 11am.':
    'De abril a outubro há também Eucaristia no 1º domingo do mês, às 11h.',
  'evensong on the 3rd sunday of the month: 5.30pm from april to october, 3.30pm from november to march.':
    'Oração da Tarde cantada no 3º domingo do mês: às 17h30 de abril a outubro e às 15h30 de novembro a março.',
  'eucharist on the 2nd sunday of the month at 2.30pm, from easter to october.': 'Eucaristia no 2º domingo do mês, às 14h30, da Páscoa a outubro.',
  'choral evensong on the 2nd sunday of the month at 4.30pm, from april to september.':
    'Oração da Tarde com coro no 2º domingo do mês, às 16h30, de abril a setembro.',
  "choral evensong on sundays and wednesdays at 5.30pm in st salvador's chapel, during term.":
    'Oração da Tarde com coro aos domingos e às quartas, às 17h30, na St Salvador’s Chapel, durante o período letivo.',
  'holy eucharist on wednesdays at 1.10pm during university semesters, at the chaplaincy centre in potterrow.':
    'Santa Eucaristia às quartas, às 13h10, durante o semestre da universidade, no Chaplaincy Centre, em Potterrow.',
  'no choral evensong in july, august and december.': 'Em julho, agosto e dezembro não há Oração da Tarde com coro.',
  'holy communion every second wednesday at 10am. check the dates with the church.':
    'Santa Comunhão quarta sim, quarta não, às 10h. Confirme as datas com a igreja.',
  'eucharist every second wednesday at 10.15am. check the dates with the church.':
    'Eucaristia quarta sim, quarta não, às 10h15. Confirme as datas com a igreja.',
  'holy communion at 10.30am, from october to march. check the dates with the church.':
    'Santa Comunhão às 10h30, de outubro a março. Confirme as datas com a igreja.',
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
  // Escócia
  'lay leader': 'líder leigo(a)',
  'lay reader': 'leitor(a) leigo(a)',
  'rector and lead pastor': 'reitor(a) e pastor(a) titular',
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
