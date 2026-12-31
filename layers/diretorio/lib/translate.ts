import { noteInPortuguese, type Translate } from './notes'
import type { Lang } from './types'

/**
 * Textos que a igreja escreveu e o banco guarda numa língua só: o nome de cada culto e a
 * apresentação dela. Aqui eles ganham as outras línguas; o espanhol fica em `spanish-names.ts`,
 * que só as páginas em espanhol baixam. O que não está aqui aparece como
 * foi escrito, e o teste `translate.test.ts` avisa quando uma ficha traz um nome novo.
 */
export const key = (text: string) => text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()

/* ---------- do inglês e do espanhol para o português ---------- */

type Gender = 'a' | 'o'
/** [nome em inglês, nome na outra língua, gênero do que vem depois] */
type Bases = Array<[string, string, Gender]>
type Styles = Record<string, (gender: Gender) => string>
const BASES: Bases = [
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
const STYLES: Styles = {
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
  'sung evensong': 'Oração da Tarde cantada',
  'choral matins': 'Matinas com coro',
  'sung matins': 'Matinas cantadas',
  'morning worship': 'Culto da manhã',
  'evening worship': 'Culto da noite',
  'service of the word': 'Culto da Palavra',
  'café church': 'Culto em clima de café',
  'service times vary: see the calendar': 'O horário muda de semana para semana: veja a agenda da igreja',
  taizé: 'Taizé',
  "lord's supper": 'Ceia do Senhor',
  'online worship': 'Culto on-line',
  'worship in spanish': 'Culto em espanhol',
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
  'centering prayer': 'Oração centrante',
  'night service': 'Culto da noite',
  // Gales, Irlanda, Austrália, Nova Zelândia e África do Sul
  'afternoon service': 'Culto da tarde',
  'all age communion': 'Santa Comunhão para todas as idades',
  'all age eucharist': 'Eucaristia para todas as idades',
  'all age service': 'Culto para todas as idades',
  angelus: 'Ângelus',
  benediction: 'Bênção do Santíssimo',
  'bible study': 'Estudo bíblico',
  'café worship': 'Culto em clima de café',
  'celtic praise': 'Louvor celta',
  "children's service": 'Culto infantil',
  'chill and chat': 'Encontro para conversar',
  'combined service': 'Culto conjunto',
  'late evening office': 'Oração da Noite',
  'gospel service': 'Culto gospel',
  'service with baptism': 'Culto com batismo',
  'all age family service': 'Culto em família',
  'dementia-friendly service': 'Culto acolhedor para pessoas com demência',
  'morning prayer, holy communion or service of the word': 'Oração da Manhã, Santa Comunhão ou Culto da Palavra',
  'morning prayer, holy communion or family service': 'Oração da Manhã, Santa Comunhão ou Culto em família',
  'choral evensong, compline or holy communion': 'Oração da Tarde com coro, Oração da Noite ou Santa Comunhão',
  'community eucharist': 'Eucaristia da comunidade',
  'community worship': 'Culto da comunidade',
  'contemplative prayer with icons': 'Oração contemplativa com ícones',
  'contemporary all age service': 'Culto contemporâneo para todas as idades',
  'contemporary evening service': 'Culto contemporâneo da noite',
  'contemporary worship and communion': 'Culto contemporâneo com Comunhão',
  'discipleship sunday': 'Domingo do discipulado',
  'early service': 'Culto bem cedo',
  'eucharist without music': 'Eucaristia sem música',
  'evening praise': 'Louvor da noite',
  'evening prayer with prayers for healing': 'Oração da Tarde com orações por cura',
  'family teatime worship': 'Culto em família na hora do chá',
  'joint service with other churches': 'Culto junto com outras igrejas',
  'junior church': 'Culto infantil',
  litany: 'Litania',
  'liturgical service': 'Culto litúrgico',
  'liturgy of the word': 'Liturgia da Palavra',
  'mass with prayers for healing': 'Missa com orações por cura',
  meditation: 'Meditação',
  'midweek prayers': 'Orações do meio da semana',
  'midweek service': 'Culto do meio da semana',
  'multicultural service': 'Culto multicultural',
  'multicultural family service': 'Culto multicultural em família',
  'nextgen service': 'Culto da nova geração (NextGen)',
  'pilgrim prayers': 'Orações dos peregrinos',
  praise: 'Louvor',
  'praise and worship': 'Louvor e adoração',
  'praise service': 'Culto de louvor',
  'prayer and worship': 'Oração e adoração',
  'prayer cell': 'Célula de oração',
  'prayer meeting': 'Reunião de oração',
  'prayers and bears (for under 5s)': 'Orações e ursinhos (até 5 anos)',
  'prayers and create (for children)': 'Orações e artes (para crianças)',
  'prayers and meditation': 'Orações e meditação',
  'prayers for growth': 'Orações pelo crescimento',
  'prayers for healing': 'Orações por cura',
  'reflection, prayers and communion': 'Reflexão, orações e Comunhão',
  reflections: 'Reflexões',
  'requiem eucharist': 'Eucaristia pelos falecidos',
  rosary: 'Rosário',
  'said eucharist and healing prayers': 'Eucaristia sem música, com orações por cura',
  'said mass, traditional language': 'Missa sem música, em linguagem tradicional',
  'service for people living with disability': 'Culto para pessoas com deficiência',
  'service for young adults': 'Culto para jovens adultos',
  'service for young people': 'Culto para jovens',
  'service in easy english': 'Culto em inglês fácil',
  'service in english and karen': 'Culto em inglês e karen',
  'service in mandarin and cantonese': 'Culto em mandarim e cantonês',
  'simple communion': 'Comunhão simples',
  'singing bowls': 'Meditação com taças sonoras',
  'songs of praise': 'Cânticos de louvor',
  'student service': 'Culto de estudantes',
  'sudanese service': 'Culto sudanês',
  'the gathering place': 'Encontro (The Gathering Place)',
  vigil: 'Vigília',
  'vigil mass': 'Missa da vigília',
  'whanau service': 'Culto em família (whānau)',
  'wild church': 'Culto ao ar livre',
  'y ffordd (the way)': 'Y Ffordd (O Caminho)',
  'youth meeting': 'Encontro de jovens',
  'youth service': 'Culto de jovens',
  misa: 'Missa',
  'santa misa': 'Santa Missa',
  eucaristía: 'Eucaristia',
  'santa eucaristía': 'Santa Eucaristia',
  'culto en español': 'Culto em espanhol',
  // Sri Lanka, Singapura e Jamaica
  'bilingual service': 'Culto bilíngue',
  'combined service in sinhala, tamil and english': 'Culto conjunto em cingalês, tâmil e inglês',
  'prayer meeting and bible study': 'Reunião de oração e estudo bíblico',
  'service in sinhala and english': 'Culto em cingalês e inglês',
  'service in sinhala and tamil': 'Culto em cingalês e tâmil',
  'service in sinhala, tamil and english': 'Culto em cingalês, tâmil e inglês',
  // Golfo
  'prayer service': 'Culto de oração',
  // Japão e Hong Kong
  'liturgy of the word with communion': 'Liturgia da Palavra com Comunhão',
  'memorial service': 'Culto pelos falecidos',
  'sunday school': 'Escola dominical',
  // Escócia, planilha de 30/12/2026
  'lunchtime service': 'Culto na hora do almoço',
  'holy communion or morning praise': 'Santa Comunhão ou louvor da manhã',
  'holy communion with praise': 'Santa Comunhão com louvor',
  'eucharist or service of the word': 'Eucaristia ou Culto da Palavra',
  'eucharist, matins or service of the word': 'Eucaristia, Matinas ou Culto da Palavra',
  'evening prayer with hymns': 'Oração da Tarde com hinos',
  'prayers for peace': 'Orações pela paz',
  'silent prayer': 'Oração em silêncio',
  'jesus prayer': 'Oração de Jesus',
  'ecumenical prayer': 'Oração ecumênica',
  'ecumenical service': 'Culto ecumênico',
  'hungarian community service': 'Culto da comunidade húngara',
  'choral compline': 'Oração da Noite com coro',
  'sung compline': 'Oração da Noite cantada',
  'compline and benediction': 'Oração da Noite e Bênção do Santíssimo',
  'solemn evensong and benediction': 'Oração da Tarde solene e Bênção do Santíssimo',
  'evensong and benediction': 'Oração da Tarde cantada e Bênção do Santíssimo',
  'choral evensong and benediction': 'Oração da Tarde com coro e Bênção do Santíssimo',
  'evening prayer and exposition': 'Oração da Tarde e exposição do Santíssimo',
  'morning prayer and low mass': 'Oração da Manhã e Missa sem música',
  'hymns and tea': 'Hinos e chá',
  'eucharist or communion from the reserved sacrament': 'Eucaristia ou Comunhão com o sacramento reservado',
  'holy eucharist or communion from the reserved sacrament': 'Santa Eucaristia ou Comunhão com o sacramento reservado',
  'sung eucharist or communion from the reserved sacrament': 'Eucaristia cantada ou Comunhão com o sacramento reservado',
  'sung matins or communion from the reserved sacrament': 'Matinas cantadas ou Comunhão com o sacramento reservado',
  'service of the word or communion from the reserved sacrament': 'Culto da Palavra ou Comunhão com o sacramento reservado',
  'family sung eucharist': 'Eucaristia cantada em família',
  'morning worship or said eucharist': 'Culto da manhã ou Eucaristia sem música',
  'plainsong eucharist': 'Eucaristia com cantochão',
  'stations of the cross': 'Via-sacra',
  'prayer book service': 'Culto do Livro de Oração',
  // Gales, planilha de 30/12/2026
  'adoration of the blessed sacrament': 'Adoração ao Santíssimo Sacramento',
  'afternoon prayer': 'Oração no meio da tarde',
  'all sorts service': 'Culto All Sorts',
  'bubble church': 'Bubble Church (para crianças pequenas)',
  'café praise': 'Café com louvor',
  'cathedral eucharist': 'Eucaristia da catedral',
  'chocolate church': 'Encontro com chocolate (Chocolate Church)',
  'eucharist with hymns': 'Eucaristia com hinos',
  'evening prayer with sermon': 'Oração da Tarde com sermão',
  'forest church': 'Culto ao ar livre (Forest Church)',
  'holy communion with hymns': 'Santa Comunhão com hinos',
  'holy communion with music': 'Santa Comunhão com música',
  'holy eucharist with hymns': 'Santa Eucaristia com hinos',
  'informal evening worship': 'Culto informal da noite',
  'lay-led morning prayer': 'Oração da Manhã conduzida por leigos',
  'lay-led service': 'Culto conduzido por leigos',
  'morning prayer with hymns': 'Oração da Manhã com hinos',
  'morning prayer with sermon': 'Oração da Manhã com sermão',
  'open house eucharist': 'Eucaristia de portas abertas',
  'open prayer': 'Oração aberta a todos',
  'ponder and wander': 'Meditação e caminhada (Ponder and Wander)',
  'relaxed service': 'Culto descontraído',
  'youth mass': 'Missa de jovens',
  // Quênia
  'adult service': 'Culto de adultos',
  'combined service with teenagers': 'Culto conjunto com adolescentes',
  'early morning service': 'Culto do início da manhã',
  'holy communion for seniors': 'Santa Comunhão para idosos',
  'lunch hour holy communion': 'Santa Comunhão na hora do almoço',
  'lunch hour service': 'Culto na hora do almoço',
  'prayer and healing service': 'Culto de oração e cura',
  'second service': 'Segundo culto',
  'service for the deaf': 'Culto para surdos',
  "teens' service": 'Culto de adolescentes',
  'thanksgiving service': 'Culto de ação de graças',
  'vuka service': 'Culto VUKA',
  'youth and teens service': 'Culto de jovens e adolescentes',
  'youth and young adults service': 'Culto de jovens e jovens adultos',
  'youth service in the old church': 'Culto de jovens, na igreja antiga',
  'there is also a third sunday service, but its time is not published.': 'Há também um terceiro culto aos domingos, mas o horário não foi publicado.',
  'on sundays with a combined service there is no 11am service.': 'Nos domingos de culto conjunto, não há o das 11h.',
  'some sundays have one combined service at 9.15am after the 7am service.': 'Em alguns domingos há um só culto conjunto, às 9h15, depois do das 7h.',
  // lotes P-001 a P-006 (30/12/2026)
  'bilingual praise and worship': 'Louvor e adoração em duas línguas',
  'blended service': 'Culto tradicional e contemporâneo',
  'community hymn singing': 'Canto comunitário de hinos',
  'deliverance hour': 'Hora de libertação (Deliverance Hour)',
  'evening eucharist': 'Eucaristia da noite',
  'evening prayer with holy communion': 'Oração da Tarde com Santa Comunhão',
  'evensong with holy communion': 'Oração da Tarde cantada, com Santa Comunhão',
  'fasting and prayer': 'Jejum e oração',
  'holy eucharist in arabic and english': 'Santa Eucaristia em árabe e inglês',
  'holy eucharist in english and tamil': 'Santa Eucaristia em inglês e tâmil',
  'holy eucharist in sinhala and tamil': 'Santa Eucaristia em cingalês e tâmil',
  'holy eucharist, daily office or taizé prayer': 'Santa Eucaristia, Ofício Diário ou oração de Taizé',
  'holy mass': 'Santa Missa',
  'junior church eucharist': 'Eucaristia da Junior Church (jovens)',
  'midweek prayer service': 'Culto de oração do meio da semana',
  'morning glory': 'Oração ao amanhecer (Morning Glory)',
  'morning prayer on zoom': 'Oração da Manhã pelo Zoom',
  'night of glory': 'Vigília Night of Glory',
  "one o'clock prayer": 'Oração das 13h',
  'online lunch hour service': 'Culto on-line na hora do almoço',
  'online overnight prayers': 'Vigília on-line',
  psalmody: 'Canto de salmos',
  'responsorial eucharist': 'Eucaristia com cânticos em responsório',
  'service in runyoro and rutooro': 'Culto em runyoro e rutooro',
  'service in runyoro, rutooro and english': 'Culto em runyoro, rutooro e inglês',
  'service of silence and sharing': 'Culto de silêncio e partilha',
  'south sudanese service': 'Culto sul-sudanês',
  'sunday school eucharist': 'Eucaristia da escola dominical',
  "sunday school and teens' chapel": 'Escola dominical e capela dos adolescentes',
  'trilingual service': 'Culto em três línguas',
  'young adults service': 'Culto de jovens adultos',
  'youth eucharist': 'Eucaristia de jovens',
}

/** O que uma língua precisa para traduzir os nomes de culto e os avisos escritos em inglês. */
export interface ServiceWords {
  bases: Bases
  styles: Styles
  names: Record<string, string>
  note: (text: string, name: Translate) => string | undefined
  rite: string
  prayerBook: string
  bilingual: string
  and: (next: string) => string
  or: (next: string) => string
}

export function serviceTranslator({ bases, styles, names, note, rite: riteWord, prayerBook, bilingual: bilingualWord, and, or }: ServiceWords): Translate {
  const nameOf = (name: string): string | undefined => {
    if (names[name]) return names[name]
    const base = bases.find(([english]) => name === english || name.endsWith(` ${english}`))
    if (base) {
      const [english, translated, gender] = base
      const kinds = name.slice(0, -english.length).trim().split(' ').filter(Boolean)
      if (kinds.every((kind) => styles[kind]) && kinds.at(-1) !== 'and') return [translated, ...kinds.map((kind) => styles[kind]!(gender))].join(' ')
    }
    // "Holy Communion, Morning Prayer or Family Service": uma lista, que termina em "or"
    const [, head, rest] = /^([^,]+), (.+ or .+)$/.exec(name) ?? []
    const listed = head && rest ? [nameOf(head), nameOf(rest)] : []
    if (listed[0] && listed[1]) return listed.join(', ')
    // "Holy Communion or Morning Prayer": os dois nomes, cada um traduzido
    const [, first, link, second] = /^(.+) (or|and) (.+)$/.exec(name) ?? []
    const both = first && second ? [nameOf(first), nameOf(second)] : []
    return both[0] && both[1] ? both.join((link === 'or' ? or : and)(both[1])) : undefined
  }
  const translate = (label: string): string | undefined => {
    // "BCP", na Inglaterra, é o Livro de Oração Comum de 1662.
    const [, name = '', rite, bcp, bilingual] = /^(.*?)(?:, rite (i{1,2})|, (bcp)| (\(bilingual\)))?$/.exec(key(label)) ?? []
    const translated = nameOf(name) ?? (label.endsWith('.') ? note(label, translate) : undefined)
    const detail = rite ? `, ${riteWord} ${rite.toUpperCase()}` : bcp ? `, ${prayerBook}` : bilingual ? ` (${bilingualWord})` : ''
    return translated && translated + detail
  }
  return translate
}

const toPortuguese = serviceTranslator({
  bases: BASES,
  styles: STYLES,
  names: TO_PORTUGUESE,
  note: noteInPortuguese,
  rite: 'Rito',
  prayerBook: 'LOC de 1662',
  bilingual: 'bilíngue',
  and: () => ' e ',
  or: () => ' ou ',
})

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
  'aqui só há culto às sextas. aos domingos a igreja se reúne em almancil.': 'Only on Fridays here. On Sundays the church meets in Almancil.',
  'sem horário definido por enquanto': 'No set time for now',
  'entrar em contato.': 'Get in touch.',
  'entrar em contato via whatsapp': 'Get in touch on WhatsApp',
  misa: 'Mass',
  'santa misa': 'Holy Mass',
  eucaristía: 'Eucharist',
  'santa eucaristía': 'Holy Eucharist',
  'culto en español': 'Worship in Spanish',
}

/** A tradução dos nomes para uma língua: `undefined` para o que ela não conhece. */
export interface Names {
  service: Translate
  role: Translate
  description?: Translate
}

/** Cada página traz os nomes da sua língua; os espanhóis chegam por `provideNames`, na página em espanhol. */
const NAMES: Partial<Record<Lang, Names>> = {
  pt: { service: toPortuguese, role: (role) => roleInPortuguese(role) },
  en: { service: (label) => TO_ENGLISH[key(label)], role: () => undefined, description: (text) => ENGLISH_DESCRIPTIONS.get(key(text)) },
}
export const provideNames = (lang: Lang, names: Names) => void (NAMES[lang] = names)

/** O nome de um culto na língua da página, ou como está no banco quando não sabemos traduzir. */
export function serviceName<Label extends string | undefined>(label: Label, lang: Lang): Label | string {
  if (!label) return label
  return NAMES[lang]?.service(label) ?? label
}

/** Este nome de culto aparece bem em todas as línguas? Número de telefone não precisa de tradução. */
export const isTranslated = (label: string) =>
  /^[\d\s()+-]+$/.test(label) || (Boolean(TO_ENGLISH[key(label)] ?? toPortuguese(label)) && (!NAMES.es || Boolean(NAMES.es.service(label))))

/* ---------- a função de cada pessoa do clero ---------- */

const ROLES: Record<string, string> = {
  rector: 'reitor(a)',
  vicar: 'vigário(a)',
  pastor: 'pastor(a)',
  dean: 'deão ou deã',
  provost: 'preboste',
  'vice-provost': 'vice-preboste',
  'vicar general': 'vigário(a)-geral',
  missionary: 'missionário(a)',
  'presiding bishop': 'bispo(a) presidente',
  'lay chaplain': 'capelão ou capelã, leigo(a)',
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
  'auxiliary minister': 'ministro(a) auxiliar',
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
  // Europa
  'assistant chaplain': 'capelão ou capelã auxiliar',
  'senior chaplain': 'capelão ou capelã titular',
  'lead chaplain': 'capelão ou capelã titular',
  'licensed lay minister': 'ministério leigo licenciado',
  'mission coordinator': 'coordenação da missão',
  'pastoral support': 'apoio pastoral',
  missioner: 'missionário(a)',
  minister: 'ministro(a)',
  'team leader': 'líder da equipe',
  'pastoral team': 'equipe pastoral',
  'rector and dean': 'reitor(a) e deão ou deã',
  'bishop and rector': 'bispo(a) e reitor(a)',
  'coadjutor bishop': 'bispo(a) coadjutor(a)',
  catechist: 'catequista',
  'incumbent and dean': 'responsável pela paróquia e deão ou deã',
  'dean and rector': 'deão ou deã e reitor(a)',
  'rector and pastor': 'reitor(a) e pastor(a)',
  // Gales, Irlanda, Nova Zelândia, África do Sul e Austrália
  'licensed priest': 'presbítero(a) com licença',
  'regional dean': 'deão ou deã regional',
  'deacon and port chaplain': 'diácono(a) e capelão(ã) do porto',
  'priest of the igbo congregation': 'presbítero(a) da congregação igbo',
  'locum priest': 'presbítero(a) substituto(a)',
  'locum minister': 'ministro(a) substituto(a)',
  'locum associate priest': 'presbítero(a) associado(a) substituto(a)',
  'locum assistant priest': 'presbítero(a) auxiliar substituto(a)',
  'minister-in-charge': 'ministro(a) responsável',
  'lay minister-in-charge': 'ministro(a) leigo(a) responsável',
  'curate-in-charge': 'coadjutor(a) responsável',
  'rector or priest-in-charge': 'reitor(a) ou responsável pela paróquia',
  'rector and chaplain': 'reitor(a) e capelão ou capelã',
  'rector and archdeacon': 'reitor(a) e arcediago(a)',
  'rector & pastor': 'reitor(a) e pastor(a)',
  'assistant rector': 'reitor(a) auxiliar',
  'co-vicar': 'vigário(a), em equipe',
  'assistant vicar': 'vigário(a) auxiliar',
  "dean's vicar": 'vigário(a) da catedral',
  "bishop's curate": 'coadjutor(a) do bispo',
  'regional priest': 'presbítero(a) regional',
  'priest-in-charge and chaplain': 'responsável pela paróquia e capelão ou capelã',
  'pioneer priest': 'presbítero(a) de novas comunidades',
  'pioneer minister': 'ministro(a) de novas comunidades',
  'priest missioner': 'presbítero(a) missionário(a)',
  'priest guardian': 'presbítero(a) responsável',
  'house for duty priest': 'presbítero(a) residente',
  'vicar and ministry area leader': 'vigário(a) e líder da área de ministério',
  'ministry area leader': 'líder da área de ministério',
  'local ministry area dean': 'deão ou deã da área de ministério',
  'mission area leader': 'líder da área de missão',
  'mission area priest': 'presbítero(a) da área de missão',
  'mission hub leader': 'líder do núcleo de missão',
  'honorary assistant priest': 'presbítero(a) auxiliar voluntário(a)',
  'honorary associate priest': 'presbítero(a) associado(a) voluntário(a)',
  'honorary assistant minister': 'ministro(a) auxiliar voluntário(a)',
  'honorary assisting clergy': 'clero auxiliar voluntário',
  'associate priest of adult education and communications': 'presbítero(a) associado(a), formação de adultos e comunicação',
  'ordained local minister': 'ministro(a) ordenado(a) local',
  'non-stipendiary minister': 'ministro(a) voluntário(a)',
  'superintending minister': 'ministro(a) supervisor(a)',
  'pastoral minister': 'ministro(a) pastoral',
  'focal minister': 'ministro(a) de referência',
  'student minister': 'ministro(a) em formação',
  'youth minister': 'ministro(a) de jovens',
  'presbyterian minister': 'ministro(a) presbiteriano(a)',
  'uniting church pastor': 'pastor(a) da Uniting Church',
  'associate pastor': 'pastor(a) associado(a)',
  'executive pastor': 'pastor(a) executivo(a)',
  'youth pastor': 'pastor(a) de jovens',
  'canon pastor': 'cônego(a) pastor(a)',
  'children and families pastor': 'pastor(a) de crianças e famílias',
  'mandarin congregation pastor': 'pastor(a) da congregação em mandarim',
  'community chaplain': 'capelão ou capelã da comunidade',
  'church leader': 'líder da igreja',
  'ministry enabler': 'apoio ao ministério',
  elder: 'presbítero(a) regente',
  precentor: 'chantre',
  canon: 'cônego(a)',
  'sub-dean': 'vice-deão ou vice-deã',
  // Índia, África e Pacífico
  'presbyter-in-charge': 'presbítero(a) responsável',
  'assistant presbyter': 'presbítero(a) auxiliar',
  'missionary-in-charge': 'missionário(a) responsável',
  'honorary vicar': 'vigário(a) voluntário(a)',
  'honorary curate': 'coadjutor(a) voluntário(a)',
  'lay archdeacon': 'arcediago(a) leigo(a)',
  'canon residentiary': 'cônego(a) residente',
  archdeacon: 'arcediago(a)',
  archbishop: 'arcebispo(a)',
  bishop: 'bispo(a)',
  'assistant bishop': 'bispo(a) auxiliar',
  // Moçambique, Angola, Singapura, Taiwan e Jamaica
  'auxiliary priest': 'presbítero(a) auxiliar',
  'bishop of singapore': 'bispo(a) de Singapura',
  'dean of the diocese': 'deão ou deã da diocese',
  evangelist: 'evangelista',
  'resident priest': 'presbítero(a) residente',
  'covering the vacancy': 'atende enquanto não há titular',
}

/** A função numa língua; `interim` e `founding` dizem o que vem junto de "Interim Rector" e "Founding Pastor". */
export const roleTranslator =
  (roles: Record<string, string>, interim: string, founding: string): Translate =>
  (role) => {
    const [, style, name = ''] = /^(?:(interim|acting|founding) )?(.+)$/.exec(key(role)) ?? []
    const base = roles[name]
    return base && base + (!style ? '' : ` (${style === 'founding' ? founding : interim})`)
  }
const roleInPortuguese = roleTranslator(ROLES, 'interino/a', 'fundação da igreja')

/** "The Rev. Ana Lima, Rector": o nome fica como a igreja escreve; a função, na língua da página. */
export function clergyName(entry: string, lang: Lang): string {
  const [, name, role] = /^(.+), ([^,]+)$/.exec(entry) ?? []
  const translated = role ? NAMES[lang]?.role(role) : undefined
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
export const writtenLanguage = (country: string): Lang => (['BR', 'PT'].includes(country) ? 'pt' : SPANISH.has(country) ? 'es' : 'en')

/** O texto da igreja na língua da página; `original` diz que ele ficou na língua dela. */
export function descriptionIn(text: string, lang: Lang, writtenIn: Lang): { text: string; translated: boolean; original: boolean } {
  const translated = NAMES[lang]?.description?.(text)
  // Só símbolos, sem palavras: serve para qualquer língua.
  const wordless = !/\p{L}{2}/u.test(text)
  return { text: translated ?? text, translated: Boolean(translated), original: !translated && !wordless && lang !== writtenIn }
}
