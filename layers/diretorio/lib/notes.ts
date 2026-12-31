/**
 * Os avisos que vêm junto com os horários ("In July and August the service is at 11am."), em
 * português; os espanhóis ficam em `spanish-names.ts`, com as mesmas formas. Eles são escritos com poucas formas de frase, então a tradução é por forma: cada
 * frase é procurada na lista, e o que muda de igreja para igreja (hora, meses, dia, nome do culto,
 * lugar) é traduzido à parte. Uma frase sem forma conhecida devolve `undefined`, e o teste acusa.
 */
export type Translate = (text: string) => string | undefined

const MONTHS: Record<string, string> = {
  January: 'janeiro',
  February: 'fevereiro',
  March: 'março',
  April: 'abril',
  May: 'maio',
  June: 'junho',
  July: 'julho',
  August: 'agosto',
  September: 'setembro',
  October: 'outubro',
  November: 'novembro',
  December: 'dezembro',
  Easter: 'Páscoa',
}
const DAYS: Record<string, string> = {
  Sunday: 'domingo',
  Monday: 'segunda',
  Tuesday: 'terça',
  Wednesday: 'quarta',
  Thursday: 'quinta',
  Friday: 'sexta',
  Saturday: 'sábado',
}
const PERIODS: Record<string, string> = {
  'in summer': 'no verão',
  'in winter': 'no inverno',
  'in lent': 'na Quaresma',
  'in term time': 'no período letivo',
  'during school terms': 'no período letivo',
  'on wednesdays during school terms': 'às quartas, no período letivo,',
  'during daylight saving time': 'no horário de verão',
}
const KINDS: Record<string, string> = {
  morning: 'da manhã',
  afternoon: 'da tarde',
  evening: 'da noite',
  youth: 'de jovens',
  'children’s': 'infantil',
  'evening and Wednesday': 'da noite e de quarta',
  'evening and midweek': 'da noite e do meio da semana',
}

const month = `(?:${Object.keys(MONTHS).join('|')})`
const day = `(?:${Object.keys(DAYS).join('|')})`
const ordinal = '(?:1st|2nd|3rd|4th|5th|last)'
const list = (item: string) => `${item}(?:, ${item})*(?: and ${item})?`
const time = '(?:\\d{1,2}(?:\\.\\d{2})?[ap]m|12 noon)'
/** "4 pm" → 16 e o que vem depois do ponto. */
export const readTime = (text: string): [hours: number, minutes: string] => {
  if (text === '12 noon') return [12, '']
  const [, hour = '', minutes = '', half] = /^(\d+)(?:\.(\d+))?([ap])m$/.exec(text) ?? []
  return [(Number(hour) % 12) + (half === 'p' ? 12 : 0), minutes]
}
const isMasculine = (name: string) => name === 'Sunday' || name === 'Saturday'
/** "January, May and July" vira "janeiro, maio e julho". */
const each = (text: string, item: string, translate: (item: string) => string) => text.replace(new RegExp(item, 'g'), translate).replace(/ and /g, ' e ')

function clock(text: string): string {
  if (text === '12 noon') return 'ao meio-dia'
  const [hours, minutes] = readTime(text)
  return `${hours === 1 ? 'à' : 'às'} ${hours}h${minutes}`
}

/** O que muda na frase, e como se reconhece em inglês. */
export const PATTERNS = {
  T: time,
  P: `(?:[Ii]n (?:${list(month)}|summer|winter|Lent|term time)|[Ff]rom ${month} to ${month}|[Ff]rom (?:\\d+ )?${month}|[Uu]ntil \\d+ ${month}|During (?:daylight saving time|school terms)|On Wednesdays during school terms)`,
  M: list(month),
  O: `[Oo]n the ${list(ordinal)} ${day}s?(?: of the month)?`,
  R: ordinal,
  D: `on ${list(`${day}s`)}`,
  K: `(?:${Object.keys(KINDS).join('|')}|${time}|${day})`,
  N: '[A-Z][A-Za-zé’ ]*?',
  X: '.+?',
}
type Slots = Record<keyof typeof PATTERNS, (text: string, name: Translate) => string | undefined>

/** Como cada parte fica em português. */
const PORTUGUESE: Slots = {
  // hora: "às 9h30"
  T: clock,
  // época: "em julho e agosto", "de abril a setembro", "no verão"
  P: (text) => {
    if (PERIODS[text.toLowerCase()]) return PERIODS[text.toLowerCase()]
    const months = each(text.replace(/^\w+ /, ''), month, (name) => MONTHS[name]!)
    const [start = '', end] = months.split(' to ')
    if (end) return `${start === 'Páscoa' ? 'da' : 'de'} ${start} a ${end}`
    if (/^in/i.test(text)) return `em ${months}`
    return /^until/i.test(text) ? `até ${months.replace(' ', ' de ')}` : `a partir de ${months.replace(/^(\d+) /, '$1 de ')}`
  },
  // meses soltos: "fevereiro, abril e junho"
  M: (text) => each(text, month, (name) => MONTHS[name]!),
  // dia do mês: "no 2º e no 4º domingo do mês"
  O: (text) => {
    const name = new RegExp(day).exec(text)![0]
    const [a, mark] = isMasculine(name) ? ['no', 'º'] : ['na', 'ª']
    const which = text.match(new RegExp(ordinal, 'g'))!.map((one) => `${a} ${one === 'last' ? (a === 'no' ? 'último' : 'última') : parseInt(one) + mark}`)
    return `${which.join(', ').replace(/, (?=[^,]*$)/, ' e ')} ${DAYS[name]}${text.endsWith('month') ? ' do mês' : ''}`
  },
  // número do domingo ou do sábado: "4º"
  R: (text) => (text === 'last' ? 'último' : `${parseInt(text)}º`),
  // dia da semana: "aos domingos", "às quartas"
  D: (text) =>
    text
      .slice(3)
      .replace(new RegExp(`(${day})s`, 'g'), (_, name: string) => `${isMasculine(name) ? 'aos' : 'às'} ${DAYS[name]}s`)
      .replace(/ and /g, ' e '),
  // qual culto: "da manhã", "das 11h30", "de quarta"
  K: (text) => KINDS[text] ?? (DAYS[text] ? `de ${DAYS[text]}` : clock(text).replace(/^ao/, 'do').replace(/^às/, 'das').replace(/^à/, 'da')),
  // nome do culto
  N: (text, name) => name(text),
  // nome próprio, que fica como está
  X: (text) => text,
}

/** [a frase em inglês, a mesma em português]; {T1} é a hora, {P1} a época, e assim por diante (PATTERNS). */
const SENTENCES: Array<[string, string]> = [
  // lotes P-001 a P-006 (30/12/2026)
  [
    'These times are from October 2023, and the church still keeps them at the top of its page. Confirm before you go.',
    'Estes horários são de outubro de 2023, e a igreja ainda os mantém no alto da página dela. Confirme antes de ir.',
  ],
  [
    'These times are from September 2023, and the church still keeps them at the top of its page. Confirm before you go.',
    'Estes horários são de setembro de 2023, e a igreja ainda os mantém no alto da página dela. Confirme antes de ir.',
  ],
  ['There may be other services: check with the church.', 'Pode haver outros cultos: confirme com a igreja.'],
  [
    'The 9.30am, 3pm and 6pm services, and the noon youth service, are in the Chapel of St John the Baptist.',
    'Os cultos das 9h30, das 15h e das 18h, e o de jovens do meio-dia, são na Capela de São João Batista.',
  ],
  ['Some Sundays have a Liturgy of the Word instead of the Eucharist.', 'Em alguns domingos há Liturgia da Palavra em vez da Eucaristia.'],
  ['The Saturday service is at 4pm only until Easter 2027.', 'O culto de sábado é às 16h só até a Páscoa de 2027.'],
  [
    'Some Sundays have a Responsorial Eucharist at 9am and Choral Matins at 11.45am.',
    'Em alguns domingos, o culto das 9h é uma Eucaristia com cânticos em responsório, e o das 11h45 são as Matinas com coro.',
  ],
  ['There is also a Sunday service at 5pm that changes from week to week.', 'Há também um culto aos domingos, às 17h, que muda a cada semana.'],
  [
    'Some weeks also have a Said Eucharist on Tuesday at 1.15pm or on Wednesday at 6pm.',
    'Em algumas semanas há também Eucaristia sem música na terça, às 13h15, ou na quarta, às 18h.',
  ],
  ['Some Sundays have no 8am service. Check with the church.', 'Em alguns domingos não há o culto das 8h. Confirme com a igreja.'],
  ['The weekday services are in a chapel (발렌틴 성당).', 'Os cultos de dia de semana são numa capela (발렌틴 성당).'],
  ['There is no 7am service from December to February, or in July and August.', 'Não há o culto das 7h de dezembro a fevereiro, nem em julho e agosto.'],
  ['Confirm the Wednesday service with the church.', 'Confirme o culto de quarta com a igreja.'],
  [
    'From January 10, 2027, services are at a new address: 109 Yeondong-ro, Sosa-gu, Bucheon (경기도 부천시 소사구 연동로 109).',
    'A partir de 10 de janeiro de 2027, os cultos são em outro endereço: 109 Yeondong-ro, Sosa-gu, Bucheon (경기도 부천시 소사구 연동로 109).',
  ],
  [
    'In Lent the weekday times change: Monday at 7.30pm, Tuesday to Friday at 6.30am and Saturday at 10am.',
    'Na Quaresma, os horários da semana mudam: segunda às 19h30, de terça a sexta às 6h30 e sábado às 10h.',
  ],
  [
    'Not every Sunday: some Sundays people worship at home. Check the dates with the church.',
    'Não é todo domingo: em alguns, o culto é em casa. Confirme as datas com a igreja.',
  ],
  [
    'Some months the 5th Sunday service is held at home. Check the dates with the church.',
    'Em alguns meses, o culto do 5º domingo é em casa. Confirme as datas com a igreja.',
  ],
  [
    'Not every Sunday: some Sundays the service is at the church in Yokkaichi. Check the dates with the church.',
    'Não é todo domingo: em alguns, o culto é na igreja de Yokkaichi. Confirme as datas com a igreja.',
  ],
  ['On Sundays with a combined service, it is at 9am or 9.30am.', 'Nos domingos de culto conjunto, ele é às 9h ou às 9h30.'],
  ['On family Sundays the services are at 8am and 10am.', 'Nos domingos da família, os cultos são às 8h e às 10h.'],
  ['The church’s website gives both 6pm and 6.30pm for the Friday prayers.', 'O site da igreja traz duas horas para o culto de oração de sexta: 18h e 18h30.'],
  [
    'The church’s own pages give different times for the Tamil service: 9.30am, 9.45am or 10am. Confirm before you go.',
    'As páginas da igreja trazem horas diferentes para o culto em tâmil: 9h30, 9h45 ou 10h. Confirme antes de ir.',
  ],
  [
    'There is no Evensong on the patronal festival or when there is a diocesan service.',
    'Não há Oração da Tarde cantada na festa do padroeiro nem quando há culto da diocese.',
  ],
  ['The church’s own pages disagree about the day. Confirm before you go.', 'As páginas da igreja não concordam sobre o dia. Confirme antes de ir.'],
  [
    'Holy Eucharist on two Saturdays a month at 5pm. Check the dates with the church.',
    'Santa Eucaristia em dois sábados por mês, às 17h. Confirme as datas com a igreja.',
  ],
  ['Services are in the CSI Malayalam chapel in Al Hayl.', 'Os cultos são na capela da CSI Malayalam, em Al Hayl.'],
  [
    'Holy Communion in Mandarin on the 2nd and 4th Sundays of the month, and in Tamil on the 1st.',
    'Santa Comunhão em mandarim no 2º e no 4º domingo do mês, e em tâmil no 1º.',
  ],
  ['The Friday services are in Ghala, and the Sunday service is in Ruwi.', 'Os cultos de sexta são em Ghala, e o de domingo é em Ruwi.'],
  ['Holy Communion once a month in each language. In English, on the 2nd Friday.', 'Santa Comunhão uma vez por mês em cada língua. Em inglês, na 2ª sexta.'],
  ['There is no evening service in August.', 'Não há o culto da noite em agosto.'],
  [
    'On the 5th Sunday there is one service with St Stephen’s, Tala, in one of the two churches. Check the place with the parish.',
    'No 5º domingo há um só culto com a St Stephen’s, de Tala, em uma das duas igrejas. Confirme o lugar com a paróquia.',
  ],
  [
    'On the 5th Sunday there is one service with St Luke’s, Prodromi, in one of the two churches. Check the place with the parish.',
    'No 5º domingo há um só culto com a St Luke’s, de Prodromi, em uma das duas igrejas. Confirme o lugar com a paróquia.',
  ],
  ['Sunday services take place only when announced.', 'Só há culto aos domingos quando a igreja anuncia.'],
  [
    'There is also a service in Urdu on Fridays at 5.45pm at the National Evangelical Church in Kuwait City.',
    'Há também culto em urdu às sextas, às 17h45, na National Evangelical Church, na Cidade do Kuwait.',
  ],
  ['In July and August the service is at 10am.', 'Em julho e agosto, o culto é às 10h.'],
  ['Sunday School runs from September to June.', 'A escola dominical funciona de setembro a junho.'],
  ['The church’s website has had no news since 2023. Confirm before you go.', 'O site da igreja não tem notícias novas desde 2023. Confirme antes de ir.'],
  // Gales, planilha de 30/12/2026
  [
    'On some Sundays there is a joint service at another church of the group instead.',
    'Em alguns domingos, há em vez disso um culto conjunto em outra igreja do grupo.',
  ],
  ['Services on most Sundays: check the date with the church.', 'Há culto em quase todos os domingos: confirme a data com a igreja.'],
  [
    'From January to Easter 2027 there is one shared Sunday service, which moves from church to church.',
    'De janeiro à Páscoa de 2027 há um só culto conjunto aos domingos, cada vez em uma igreja.',
  ],
  [
    '{P1}, {O1} there is one joint service at {T1}, which moves between the four churches of the group.',
    '{P1}, {O1}, há um só culto conjunto, {T1}, cada vez em uma das quatro igrejas do grupo.',
  ],
  ['{P1} there is also {N1} {O1}.', '{P1}, há também {N1} {O1}.'],
  ['{P1}, {O1} the service is at {X1}.', '{P1}, {O1}, o culto é em {X1}.'],
  ['{P1} the service is in the church hall.', '{P1}, o culto é no salão da igreja.'],
  ['{P1}, {N1} {D1} at {T1} replaces Evening Prayer.', '{P1}, {D1}, {N1} {T1} substitui a Oração da Tarde.'],
  ['In the other months the service is at {X1}.', 'Nos outros meses, o culto é em {X1}.'],
  ['There is also {N1} on some Mondays at {T1}.', 'Há também {N1} em algumas segundas, {T1}.'],
  ['There is also a {N1} once a month.', 'Há também {N1} uma vez por mês.'],
  ['There is also a {N1} once a month, on a Sunday at {T1}.', 'Há também {N1} uma vez por mês, num domingo, {T1}.'],
  ['There is also {N1} once a month.', 'Há também {N1} uma vez por mês.'],
  ['There is also {N1} once a month, on a Thursday at {T1}.', 'Há também {N1} uma vez por mês, numa quinta, {T1}.'],
  ['There is also {N1} from time to time.', 'Há também {N1} de vez em quando.'],
  ['There is also an online service {D1} at {T1}.', 'Há também um culto on-line {D1}, {T1}.'],
  ['There is also {N1} online {D1} at {T1}.', 'Há também {N1} on-line {D1}, {T1}.'],
  ['There are also services on some Sundays.', 'Há também culto em alguns domingos.'],
  [
    'There is also Compline at {T1} on Mondays in Advent and on Wednesdays in Lent.',
    'Há também Oração da Noite {T1}, às segundas no Advento e às quartas na Quaresma.',
  ],
  ['On bank holidays the {K1} service is at {T1}.', 'Nos feriados, o culto {K1} é {T1}.'],
  ['{O1} the service is bilingual.', '{O1}, o culto é bilíngue.'],
  ['{O1} the service is the {N1}.', '{O1}, o culto é a {N1}.'],
  ['{O1} the service is Morning Prayer.', '{O1}, o culto é a Oração da Manhã.'],
  ['{O1} there is no {K1} service.', '{O1}, não há culto {K1}.'],
  ['No {T1} service in the summer holidays.', 'Nas férias de verão, não há o culto {T1}.'],
  ['The {K1} service is held only in the odd months, starting in January.', 'O culto {K1} é só nos meses ímpares, a partir de janeiro.'],
  ['{N1} is held only in term time.', '{N1}: só no período letivo.'],
  ['{N1} every three months, {O1}, at {T1}.', '{N1} a cada três meses, {O1}, {T1}.'],
  ['There is also {N1} every three months, {O1}, at {T1}.', 'Há também {N1} a cada três meses, {O1}, {T1}.'],
  // Escócia, planilha de 30/12/2026
  ['There is also a service {O1} at {T1} at {X1}.', 'Há também culto {O1}, {T1}, em {X1}.'],
  ['There is also {N1} {D1} at {T1} at {X1}.', 'Há também {N1} {D1}, {T1}, em {X1}.'],
  ['There is also {N1} once a month, on a Sunday at {T1}.', 'Há também {N1} uma vez por mês, num domingo, {T1}.'],
  ['There is also {N1} once a month, usually {O1}.', 'Há também {N1} uma vez por mês, em geral {O1}.'],
  ['There is also a Taizé service once a month: check the date with the church.', 'Há também um culto de Taizé uma vez por mês: confirme a data com a igreja.'],
  ['There is also a service on some Sundays at {T1}.', 'Há também culto em alguns domingos, {T1}.'],
  ['There is a midweek service: check the day and time with the church.', 'Há um culto durante a semana: confirme o dia e a hora com a igreja.'],
  ['The {K1} service is not always {O1}: check the date with the church.', 'O culto {K1} nem sempre é {O1}: confirme a data com a igreja.'],
  ['{N1} is not always {O1}: check the date with the church.', '{N1} nem sempre é {O1}: confirme a data com a igreja.'],
  [
    'The 4pm services are not always on these Sundays: check the dates with the church.',
    'Os cultos das 16h nem sempre são nestes domingos: confirme as datas com a igreja.',
  ],
  ['The {K1} service is not held every month.', 'O culto {K1} não é todo mês.'],
  ['The service alternates with {X1}.', 'O culto alterna com {X1}.'],
  ['{N1} twice a month.', '{N1} duas vezes por mês.'],
  ['Usually two services a month, at {T1}.', 'Em geral, dois cultos por mês, {T1}.'],
  ['Two Sundays a month at {T1}.', 'Dois domingos por mês, {T1}.'],
  ['Services on most Sundays at {T1}.', 'Culto em quase todos os domingos, {T1}.'],
  ['Services {O1} {P1}, and at Christmas and Easter, at {T1}.', 'Culto {O1}, {P1}, no Natal e na Páscoa, {T1}.'],
  ['These times are {P1}: check with the church for the rest of the year.', 'Estes horários são {P1}: para o resto do ano, confirme com a igreja.'],
  ['In the other months there is one service a month, at {T1}.', 'Nos outros meses, há um culto por mês, {T1}.'],
  ['On saints’ days: {N1} at {T1}.', 'Nos dias de santos: {N1} {T1}.'],
  ['{O1} the service is at the Community Centre.', '{O1}, o culto é no centro comunitário.'],
  ['{O1} the evening service is at {X1}.', '{O1}, o culto da noite é em {X1}.'],
  ['{O1} the {K1} service is an ecumenical Eucharist.', '{O1}, o culto {K1} é uma Eucaristia ecumênica.'],
  ['{O1} the service is All Age Praise.', '{O1}, o culto é de louvor para todas as idades.'],
  ['{O1} the service is held with the Church of Scotland.', '{O1}, o culto é junto com a Igreja da Escócia.'],
  ['Services are held in the Methodist church building.', 'Os cultos são no templo da Igreja Metodista.'],
  ['{N1} {O1}, at {T1} or {T2}.', '{N1} {O1}, {T1} ou {T2}.'],
  // México, planilha de 30/12/2026
  ['{N1} at {T1}: check the day with the church.', '{N1} {T1}: confirme o dia com a igreja.'],
  ['{N1} every other Thursday at {T1}.', '{N1} quinta sim, quinta não, {T1}.'],
  ['Services every two weeks: check the day and time with the church.', 'Culto semana sim, semana não: confirme o dia e a hora com a igreja.'],
  // confirmar antes de ir
  ['Check the dates with the church.', 'Confirme as datas com a igreja.'],
  ['Holy Communion once a month: check the date with the church.', 'Santa Comunhão uma vez por mês: confirme a data com a igreja.'],
  [
    'One service a month, often on the last Sunday: check the date with the church.',
    'Um culto por mês, muitas vezes no último domingo: confirme a data com a igreja.',
  ],
  ['There is worship in Arabic every Sunday.', 'Há culto em árabe todos os domingos.'],
  ['There is Holy Communion at least once a month.', 'Há Santa Comunhão pelo menos uma vez por mês.'],
  [
    'On the 5th Sunday and the 2nd Wednesday of the month, the service is only on Zoom.',
    'No 5º domingo e na 2ª quarta do mês, o culto é só pelo Zoom.',
  ],
  ['In summer, the weekday services are at 8pm.', 'No verão, os encontros durante a semana são às 20h.'],
  ['Check the date with the church.', 'Confirme a data com a igreja.'],
  ['Check the time with the church.', 'Confirme a hora com a igreja.'],
  ['Check the times with the church.', 'Confirme os horários com a igreja.'],
  // Singapura, Taiwan, Bermudas e Jamaica
  ['There are services in other languages too: check the times with the church.', 'Também há cultos em outras línguas: confirme os horários com a igreja.'],
  [
    'There is also a Sunday service at {T1} at COOS @ Jurong (Perennial Business City).',
    'Aos domingos há também um culto {T1} no COOS @ Jurong (Perennial Business City).',
  ],
  ['On the last Sunday of the month, the {T1} service is bilingual.', 'No último domingo do mês, o culto {T1} é bilíngue.'],
  ['The Thursday service is held in the Chapel of Ease Hall.', 'O culto de quinta-feira é no salão da Chapel of Ease.'],
  ['Holy Eucharist at {T1}.', 'Santa Eucaristia {T1}.'],
  ['The page does not say the day: check with the church.', 'A página não diz o dia: confirme com a igreja.'],
  ['Christmas and Easter services are at {T1}.', 'Os cultos de Natal e de Páscoa são {T1}.'],
  ['In Lent there is also a service at {T1}.', 'Na Quaresma há também um culto {T1}.'],
  // Japão, Hong Kong, Macau e Filipinas
  ['On feast days: Holy Eucharist at {T1}.', 'Nas festas: Santa Eucaristia {T1}.'],
  ['On feast days: Holy Eucharist at {T1} or {T2}.', 'Nas festas: Santa Eucaristia {T1} ou {T2}.'],
  ['On feast days: Holy Eucharist at {T1} and {T2}.', 'Nas festas: Santa Eucaristia {T1} e {T2}.'],
  ['On feast days: Holy Eucharist at {T1} and {T2} and Evening Prayer at {T3}.', 'Nas festas: Santa Eucaristia {T1} e {T2} e Oração da Tarde {T3}.'],
  ['On feast days: Morning Prayer at {T1} and Evening Prayer at {T2}.', 'Nas festas: Oração da Manhã {T1} e Oração da Tarde {T2}.'],
  [
    'On feast days: Morning Prayer at {T1}, Holy Eucharist at {T2} and Evening Prayer at {T3}.',
    'Nas festas: Oração da Manhã {T1}, Santa Eucaristia {T2} e Oração da Tarde {T3}.',
  ],
  ['Holy Eucharist on the Saturday before the first Sunday of the month, at {T1}.', 'Santa Eucaristia no sábado antes do primeiro domingo do mês, {T1}.'],
  ['The {T1} service is at the parish centre, 47 Victoria Road.', 'O culto {T1} é no centro paroquial, Victoria Road, 47.'],
  ['There is also a service at {T1} at Macau Anglican College, in Taipa.', 'Há também um culto {T1} no Macau Anglican College, em Taipa.'],
  [
    'A mission station: a small congregation that may not have its own building.',
    'É um ponto de missão: uma congregação pequena, que pode não ter templo próprio.',
  ],
  // Indonésia, Golfo e República Dominicana
  [
    'There is also a contemporary service in Pondok Indah, South Jakarta, on Sundays at 10:30.',
    'Há também um culto contemporâneo em Pondok Indah, no sul de Jacarta, aos domingos, às 10h30.',
  ],
  ['There is no Wednesday service in August or in the week after Christmas.', 'Não há culto na quarta em agosto nem na semana depois do Natal.'],
  ['The Friday service is at the Bible Society bookshop in Ghala.', 'O culto de sexta é na livraria da Sociedade Bíblica, em Ghala.'],
  ['There is also an English service in Al Khor.', 'Há também um culto em inglês em Al Khor.'],
  ['Services are on alternate Fridays: check the dates with the church.', 'Os cultos são em sextas alternadas: confirme as datas com a igreja.'],
  ['Other services are listed on the church’s website.', 'Os outros cultos estão no site da igreja.'],
  ['The congregation has no building of its own.', 'A congregação não tem templo próprio.'],
  ['Check the times for the 4th Sunday with the church.', 'Confirme com a igreja os horários do 4º domingo.'],
  ['Check the day with the church.', 'Confirme o dia com a igreja.'],
  ['Check the place before you go.', 'Confirme o lugar antes de ir.'],
  ['Check the place and time.', 'Confirme o lugar e a hora.'],
  ['Check with the church.', 'Confirme com a igreja.'],
  ['Check with the parish.', 'Confirme com a paróquia.'],
  ['Check with the church before you go.', 'Confirme com a igreja antes de ir.'],
  ['Check with the church in the other months.', 'Nos outros meses, confirme com a igreja.'],
  ['Check with the church in winter.', 'No inverno, confirme com a igreja.'],
  // horário que muda com a época
  ['{P1} the service is at {T1}.', '{P1}, o culto é {T1}.'],
  ['{P1} the {K1} service is at {T1}.', '{P1}, o culto {K1} é {T1}.'],
  ['{P1} the {K1} service is at {X1}.', '{P1}, o culto {K1} é em {X1}.'],
  ['{P1} the service is every Sunday at {T1}.', '{P1}, o culto é todos os domingos {T1}.'],
  ['{P1} the service is {D1} at {T1}.', '{P1}, o culto é {D1} {T1}.'],
  ['{P1} there is a service every Sunday at {T1}.', '{P1}, há culto todos os domingos {T1}.'],
  ['{P1} there is also a service at {T1}.', '{P1}, há também culto {T1}.'],
  ['{P1} there is also a Sunday service at {T1}.', '{P1}, há também culto aos domingos {T1}.'],
  ['{P1} there is also a service {D1} at {T1}.', '{P1}, há também culto {D1} {T1}.'],
  ['{P1} there is one service, at {T1}.', '{P1}, há um só culto, {T1}.'],
  ['{P1} there is one Sunday service, at {T1}.', '{P1}, há um só culto aos domingos, {T1}.'],
  ['{P1}, {N1} is at {T1}.', '{P1}, {N1} {T1}.'],
  ['{P1} there is {N1} at {T1}.', '{P1} há {N1} {T1}.'],
  ['{P1} the times change.', '{P1}, os horários mudam.'],
  ['{P1}, only {O1}.', '{P1}, só {O1}.'],
  ['{P1}, said Evening Prayer replaces Choral Evensong.', '{P1}, a Oração da Tarde sem música substitui a que tem coro.'],
  [
    'During school terms there is also Choral Evensong on Tuesday, Wednesday and Thursday at {T1} and on Friday at {T2}.',
    'No período letivo há também Oração da Tarde com coro na terça, na quarta e na quinta {T1} e na sexta {T2}.',
  ],
  // só numa parte do ano
  ['{P1} only.', 'Só {P1}.'],
  ['Only {P1}.', 'Só {P1}.'],
  ['Only in the even months, starting in February.', 'Só nos meses pares, a partir de fevereiro.'],
  ['Only in the odd months, starting in January.', 'Só nos meses ímpares, a partir de janeiro.'],
  ['Held only in term time.', 'Só no período letivo.'],
  ['{N1} {P1} only.', '{N1}: só {P1}.'],
  ['Services are held only {P1}.', 'Só há culto {P1}.'],
  ['Some services are held only in term time.', 'Alguns cultos são só no período letivo.'],
  ['Some services are held only in part of the year.', 'Alguns cultos são só numa parte do ano.'],
  ['Some services stop {P1}.', 'Alguns cultos param {P1}.'],
  ['The {K1} service is held only {P1}.', 'O culto {K1} é só {P1}.'],
  ['The {K1} service is held {P1}.', 'O culto {K1} é {P1}.'],
  ['The {K1} service is {P1} only.', 'O culto {K1} é só {P1}.'],
  ['The {K1} services are {P1}.', 'Os cultos {K1} são {P1}.'],
  ['The Family Service is held only in term time.', 'O culto em família é só no período letivo.'],
  ['The Wednesday prayers are held only in term time.', 'As orações de quarta são só no período letivo.'],
  ['The Thursday Eucharist is in Māori.', 'A Eucaristia de quinta é em maori.'],
  ['{N1} {D1} is held only in term time.', '{N1} {D1}: só no período letivo.'],
  ['No {K1} service {P1}.', '{P1}, não há culto {K1}.'],
  ['No {T1} service {P1}.', '{P1}, não há culto {T1}.'],
  ['No services {P1}.', '{P1}, não há culto.'],
  ['No service here {P1}.', '{P1}, não há culto aqui.'],
  ['No {N1} {P1}.', '{P1}, não há {N1}.'],
  ['There is no Evensong {P1}.', '{P1}, não há Oração da Tarde cantada.'],
  [
    'No Choral Evensong on Fridays in July, August and the choir’s holidays.',
    'Não há Oração da Tarde com coro às sextas em julho, em agosto e nas férias do coro.',
  ],
  ['The times are for autumn and winter.', 'Estes são os horários de outono e inverno.'],
  ['These are the winter times.', 'Estes são os horários de inverno.'],
  ['This is the summer time.', 'Este é o horário de verão.'],
  ['The time changes from month to month.', 'O horário muda de um mês para o outro.'],
  // domingos diferentes
  ['{O1} the service is at {T1}.', '{O1}, o culto é {T1}.'],
  ['{O1} the service is at {T1}, and the churches of the group take turns.', '{O1}, o culto é {T1}, e as igrejas do grupo se revezam.'],
  ['{O1} the service is at one of the other churches of the group.', '{O1}, o culto é em uma das outras igrejas do grupo.'],
  ['{O1} the service is held with another church.', '{O1}, o culto é junto com outra igreja.'],
  ['{O1} the service is held with {X1}.', '{O1}, o culto é junto com {X1}.'],
  ['{O1} the service is at {T1} in one month and at {T2} in the next.', '{O1}, o culto é {T1} num mês e {T2} no outro.'],
  ['{O1} the service is at {X1}, at {T1}.', '{O1}, o culto é em {X1}, {T1}.'],
  ['{O1} the service is at {X1}.', '{O1}, o culto é em {X1}.'],
  ['{O1} there is one service, at {T1}.', '{O1}, há um só culto, {T1}.'],
  ['{O1} there is no service here.', '{O1}, não há culto aqui.'],
  ['{O1} there is also a service at {T1} in the {X1}.', '{O1}, há também culto {T1} no {X1}.'],
  [
    '{O1} there is a joint service at {T1} at Forest Grove, in Aveo, where there is also Holy Communion every Sunday at {T2}.',
    '{O1}, há culto conjunto {T1} no Forest Grove, em Aveo, onde há também Santa Comunhão todos os domingos {T2}.',
  ],
  ['{O1} there is a joint service with other churches.', '{O1}, há culto junto com outras igrejas.'],
  ['{O1} the church meets in homes.', '{O1}, a igreja se reúne nas casas.'],
  ['{O1} the church visits the Uniting Church.', '{O1}, a igreja visita a Uniting Church.'],
  ['{O1}, the church announces the service.', '{O1}, a igreja anuncia como será o culto.'],
  ['On the other Sundays the service is at another church of the group.', 'Nos outros domingos, o culto é em outra igreja do grupo.'],
  ['On the other Sundays there is a combined service at {T1}, some of them at {X1}.', 'Nos outros domingos há um culto conjunto {T1}, às vezes em {X1}.'],
  ['On the other Sundays the service is at {T1} at one of the other churches.', 'Nos outros domingos, o culto é {T1} em uma das outras igrejas.'],
  [
    'On Mondays and Wednesdays, Evensong at {T1} every two weeks, or Evening Prayer at {T2}.',
    'Às segundas e às quartas, Oração da Tarde cantada {T1} semana sim, semana não, ou Oração da Tarde {T2}.',
  ],
  // cultos que não cabem na grade da semana
  ['Holy Communion is {O1}.', 'A Santa Comunhão é {O1}.'],
  ['{N1} {O1}.', '{N1} {O1}.'],
  ['{N1} {O1}: {T1} {P1}, {T2} {P2}.', '{N1} {O1}: {T1} {P1}, {T2} {P2}.'],
  ['Choral Evensong {O1}: {T1} {P1}, {T2} {P2} and in September.', 'Oração da Tarde com coro {O1}: {T1} {P1}, {T2} {P2} e em setembro.'],
  ['{N1} {O1} in {M1}.', '{N1} {O1} em {M1}.'],
  ['{N1} with other churches {O1} in {M1}.', '{N1} junto com outras igrejas {O1} em {M1}.'],
  ['{N1} {D1} at {T1}, taking turns with the other church of the parish.', '{N1} {D1} {T1}, revezando com a outra igreja da paróquia.'],
  ['{N1} every other Wednesday at {T1}.', '{N1} quarta sim, quarta não, {T1}.'],
  ['{N1} every two weeks {D1} at {T1}.', '{N1} {D1}, semana sim, semana não, {T1}.'],
  ['{N1} on one Saturday of the month at {T1}.', '{N1} num sábado do mês, {T1}.'],
  ['Evensong once a month, on a Sunday at {T1}.', 'Oração da Tarde cantada uma vez por mês, num domingo, {T1}.'],
  ['Taizé prayer four times a year, on a Sunday at {T1}.', 'Oração de Taizé quatro vezes por ano, num domingo, {T1}.'],
  ['Service every other Sunday at {T1}.', 'Culto domingo sim, domingo não, {T1}.'],
  ['Every other Sunday at {T1}.', 'Domingo sim, domingo não, {T1}.'],
  ['Services every two weeks on Sundays at {T1}.', 'Culto domingo sim, domingo não, {T1}.'],
  ['Services every two months, on a Sunday at {T1}.', 'Culto a cada dois meses, num domingo, {T1}.'],
  ['Services every two months, {O1}, at {T1}.', 'Culto a cada dois meses, {O1}, {T1}.'],
  ['Services on some Sundays at {T1}.', 'Culto em alguns domingos, {T1}.'],
  ['Services on Sundays.', 'Culto aos domingos.'],
  ['Services {O1}.', 'Culto {O1}.'],
  ['Service {O1}.', 'Culto {O1}.'],
  ['Service {O1} at {T1} in {X1}.', 'Culto {O1}, {T1}, em {X1}.'],
  ['Service {O1}, about 8.30am.', 'Culto {O1}, por volta das 8h30.'],
  ['Service at {T1} {O1} of {M1}.', 'Culto {T1} {O1} de {M1}.'],
  ['Service at {T1} on the Friday before the {R1} Sunday of the month.', 'Culto {T1} na sexta antes do {R1} domingo do mês.'],
  ['Service at {T1} on the Saturday before the {R1} Sunday of the month.', 'Culto {T1} no sábado antes do {R1} domingo do mês.'],
  ['Services at {T1} {P1}.', 'Culto {T1} {P1}.'],
  ['Services are held only from time to time.', 'Só há culto de vez em quando.'],
  ['Services by arrangement only.', 'Só há culto quando combinado antes.'],
  ['Services only at Easter and Christmas.', 'Só há culto na Páscoa e no Natal.'],
  ['Services only on Christmas Eve and Good Friday.', 'Só há culto na véspera do Natal e na Sexta-feira Santa.'],
  ['There are no regular services here at the moment.', 'Não há culto regular aqui no momento.'],
  ['There is one service a month.', 'Há um culto por mês.'],
  // o que há além da grade
  ['There are also services in the morning.', 'Há também cultos de manhã.'],
  ['There are also services every two weeks.', 'Há também cultos semana sim, semana não.'],
  ['There are also weekday services in the Brightwater care homes.', 'Há também cultos durante a semana nas casas de repouso Brightwater.'],
  ['There is a midweek service {O1}.', 'Há um culto {O1}.'],
  ['There is also Compline online.', 'Há também Oração da Noite on-line.'],
  ['There is also {N1} at {T1} on the Friday of the second weekend of the month.', 'Há também {N1} {T1} na sexta do segundo fim de semana do mês.'],
  ['There is also {N1} at {T1} on the main feast days.', 'Há também {N1} {T1} nas festas principais.'],
  ['There is also {N1} midweek at {T1}.', 'Há também {N1} durante a semana, {T1}.'],
  ['There is also {N1} on Thursday mornings.', 'Há também {N1} às quintas de manhã.'],
  ['There is also {N1} {D1} at {T1} in the chapel of {X1}.', 'Há também {N1} {D1} {T1} na capela do {X1}.'],
  ['There is also {N1} {D1}.', 'Há também {N1} {D1}.'],
  ['There is also {N1} during the week.', 'Há também {N1} durante a semana.'],
  ['There is also {N1} {O1}.', 'Há também {N1} {O1}.'],
  ['There is also a {T1} service every Sunday at {X1}.', 'Há também culto {T1} todos os domingos em {X1}.'],
  ['There is also a {T1} service every two weeks.', 'Há também culto {T1} semana sim, semana não.'],
  ['There is also a {T1} service most weeks in term time.', 'Há também culto {T1} em quase todas as semanas do período letivo.'],
  [
    'There is also a Eucharist on Sundays at {T1}, but not in January or from May to August.',
    'Há também Eucaristia aos domingos {T1}, menos em janeiro e de maio a agosto.',
  ],
  ['There is also a {N1} {D1} at {T1} at the {X1}.', 'Há também {N1} {D1} {T1} no {X1}.'],
  ['There is also a family service once a month, on a Sunday at {T1}.', 'Há também um culto em família uma vez por mês, num domingo, {T1}.'],
  ['There is also a home group {D1} at {T1}.', 'Há também um pequeno grupo {D1} {T1}.'],
  ['There is also a young adults’ group {D1} at {T1}.', 'Há também um grupo de jovens adultos {D1} {T1}.'],
  ['There is also a joint service {O1} of June and December at {T1}.', 'Há também um culto conjunto {O1} de junho e de dezembro, {T1}.'],
  ['There is also a joint service with other churches {O1}.', 'Há também um culto junto com outras igrejas {O1}.'],
  ['There is also a midweek prayer service at {T1}.', 'Há também um culto de oração durante a semana, {T1}.'],
  ['There is also a midweek service at {T1}.', 'Há também um culto durante a semana, {T1}.'],
  ['There is also a service at {T1} on the Saturday before the {R1} Sunday of the month.', 'Há também culto {T1} no sábado antes do {R1} domingo do mês.'],
  ['There is also a service at {T1} on the Saturday of the first weekend of the month.', 'Há também culto {T1} no sábado do primeiro fim de semana do mês.'],
  ['There is also a service in Tongan on Sunday afternoons.', 'Há também culto em tonganês nas tardes de domingo.'],
  ['There is also a service {D1} at {T1} at {X1}.', 'Há também culto {D1} {T1} em {X1}.'],
  ['There is also a service {O1} at {T1} {P1}.', 'Há também culto {O1} {T1} {P1}.'],
  [
    'There is also an early Sunday service, at {T1} or 9am depending on the season.',
    'Há também um culto cedo aos domingos, {T1} ou às 9h, conforme a época do ano.',
  ],
  ['There is also an online evening service {D1} at {T1}.', 'Há também um culto on-line à noite {D1} {T1}.'],
  [
    'The parish also has services in Ōtāne (St James’, 2nd and 4th Sundays, 10am) and Ormondville (Church of the Epiphany, 1st and 3rd Sundays, 10.30am).',
    'A paróquia tem culto também em Ōtāne (St James’, 2º e 4º domingos, às 10h) e em Ormondville (Church of the Epiphany, 1º e 3º domingos, às 10h30).',
  ],
  [
    'Open air worship at {T1} on the other Sundays from May to October, and Compline by candlelight at {T2} from November to April.',
    'Culto ao ar livre {T1} nos outros domingos, de maio a outubro, e Oração da Noite à luz de velas {T2}, de novembro a abril.',
  ],
  // lugar, língua e igrejas que dividem o templo
  ['The {K1} service has hymns in Torres Strait Islander languages.', 'O culto {K1} tem hinos em línguas das ilhas do Estreito de Torres.'],
  ['The children’s service is at {T1}.', 'O culto infantil é {T1}.'],
  ['The {K1} service is in English, Mandarin and Cantonese.', 'O culto {K1} é em inglês, mandarim e cantonês.'],
  ['The service is in English and Mandarin.', 'O culto é em inglês e mandarim.'],
  ['The service on the 1st Sunday is in English and Chinese.', 'O culto do 1º domingo é em inglês e chinês.'],
  ['The service on the 1st Sunday is held with the Uniting Church every two months.', 'A cada dois meses, o culto do 1º domingo é junto com a Uniting Church.'],
  ['The service is held in the Roman Catholic church in {X1}.', 'O culto é na igreja católica romana da {X1}.'],
  ['The Sunday service changes between 8am and 10am from week to week.', 'O culto de domingo muda de uma semana para a outra, entre as 8h e as 10h.'],
  ['Sunday service at {T1}.', 'Culto aos domingos, {T1}.'],
  [
    'The parish has two churches, and the service changes from one to the other each month.',
    'A paróquia tem duas igrejas, e o culto muda de uma para a outra a cada mês.',
  ],
  [
    'The parish has one Sunday service, at {T1}, and it moves from church to church.',
    'A paróquia tem um culto por domingo, {T1}, que passa de uma igreja a outra.',
  ],
  ['The parish asks everyone to join the Sunday service at {X1}, at {T1}.', 'A paróquia pede que todos vão ao culto de domingo em {X1}, {T1}.'],
  ['The church is being renovated, and services are held in other places nearby.', 'A igreja está em reforma, e os cultos são em outros lugares próximos.'],
  ['The churches of the group take turns.', 'As igrejas do grupo se revezam.'],
  ['The two services are held in different places.', 'Os dois cultos são em lugares diferentes.'],
  ['The website gives {T1} but not the day.', 'O site dá a hora, {T1}, mas não o dia.'],
  ['This church is shared by Anglicans, Methodists and Presbyterians.', 'Este templo é de anglicanos, metodistas e presbiterianos.'],
  [
    'This church is shared with other churches, which hold the services on the other Sundays.',
    'Este templo é dividido com outras igrejas, que fazem os cultos dos outros domingos.',
  ],
  ['This church is shared with the Lutherans, who lead the service {O1}.', 'Este templo é dividido com os luteranos, que dirigem o culto {O1}.'],
  ['This church is shared with the Uniting Church, which leads the service {O1}.', 'Este templo é dividido com a Uniting Church, que dirige o culto {O1}.'],
  // Escócia e Porto Rico
  ['Check the date and time with the church before you go.', 'Confirme a data e a hora com a igreja antes de ir.'],
  ['Check the time with the church before you go.', 'Confirme a hora com a igreja antes de ir.'],
  ['Check the church’s website.', 'Veja no site da igreja.'],
  ['Check the church’s website for the place and time.', 'Veja o lugar e a hora no site da igreja.'],
  ['Check with the church where the service will be.', 'Confirme com a igreja onde será o culto.'],
  ['Ask the church for the dates.', 'Pergunte as datas à igreja.'],
  ['The church’s Facebook page gives the {X1}.', 'Veja no Facebook da igreja.'],
  ['No service {P1}.', '{P1}, não há culto.'],
  ['No services at the moment.', 'Sem cultos no momento.'],
  ['Services are irregular and advertised locally.', 'Os cultos não têm data fixa e são anunciados na região.'],
  ['Two Sundays a month at 10:30.', 'Dois domingos por mês, às 10h30.'],
  ['Two Sundays a month at 11:00.', 'Dois domingos por mês, às 11h.'],
  ['The cathedral is being restored.', 'A catedral está em obras.'],
  ['Two services a month, usually on a Tuesday or a Sunday.', 'Dois cultos por mês, em geral numa terça ou num domingo.'],
  ['The service is held in the Church of Scotland building.', 'O culto é no templo da Igreja da Escócia.'],
  ['The congregation worships at {X1}.', 'A comunidade se reúne em {X1}.'],
  ['The {K1} service is held at {X1}.', 'O culto {K1} é em {X1}.'],
  ['Services are being held at the {X1}.', 'Os cultos estão sendo no {X1}.'],
  ['{P1} the services are combined with {X1}.', '{P1}, os cultos são junto com {X1}.'],
  ['{P1} there is also a Eucharist {O1} at {T1}.', '{P1}, há também Eucaristia {O1}, {T1}.'],
  ['{O1} the service changes.', '{O1}, o culto muda.'],
  ['{O1} the service alternates with {X1}.', '{O1}, o culto alterna com {X1}.'],
  ['{O1} the churches of the group worship together.', '{O1}, as igrejas do grupo cultuam juntas.'],
  ['{N1} {O1} at {T1}, {P1}.', '{N1} {O1}, {T1}, {P1}.'],
  ['{N1} at {T1}, {P1}.', '{N1} {T1}, {P1}.'],
  ['{N1} every second Wednesday at {T1}.', '{N1} quarta sim, quarta não, {T1}.'],
  ['{N1} {D1} at {T1} in {X1}, during term.', '{N1} {D1}, {T1}, em {X1}, no período letivo.'],
  ['{N1} {D1} at {T1} during university semesters, at the {X1} in {X2}.', '{N1} {D1}, {T1}, durante o semestre da universidade, no {X1}, em {X2}.'],
  ['Communion {O1} and All Age Praise {O2}, also at {T1}.', 'Comunhão {O1} e louvor para todas as idades {O2}, também {T1}.'],
  // Europa e ilhas
  [
    'Services are held only on Christmas Eve, other holidays and special celebrations.',
    'Só há culto na véspera do Natal, em outras festas e em celebrações especiais.',
  ],
  ['The congregation worships in German: check the times with the church.', 'A comunidade celebra em alemão: confirme os horários com a igreja.'],
  [
    'These are the winter times: check with the church for the rest of the year.',
    'Estes são os horários de inverno: para o resto do ano, confirme com a igreja.',
  ],
  ['The 18:30 services are at Justus Lipsius College, Minderbroederstraat 15.', 'Os cultos das 18h30 são no Justus Lipsius College, Minderbroederstraat 15.'],
  [
    'The 17:30 service is in the Niklauskapelle, in the cloister of Basel Minster.',
    'O culto das 17h30 é na Niklauskapelle, no claustro da catedral de Basileia.',
  ],
  ['Once a month, on Saturday at 17:00, the Eucharist is in French.', 'Uma vez por mês, no sábado às 17h, a Eucaristia é em francês.'],
  [
    'Services move between the temples of Gingins, Crassier and Divonne-les-Bains (France): see the calendar.',
    'Os cultos se alternam entre os templos de Gingins, Crassier e Divonne-les-Bains (França): veja a agenda.',
  ],
  [
    'This is a seasonal chaplaincy, for holidays in the mountains: check the dates.',
    'Esta capelania é de temporada, para as férias na montanha: confirme as datas.',
  ],
  ['Until 10 January 2027, services are at Betanie House, Nové sady 598/32A.', 'Até 10 de janeiro de 2027, os cultos são na Casa Betanie, Nové sady 598/32A.'],
  ['The 18:00 service is at the Marienkirche, Alexanderplatz.', 'O culto das 18h é na Marienkirche, na Alexanderplatz.'],
  [
    'Services in English are held about twice a month: see the Frauenkirche calendar.',
    'Há culto em inglês cerca de duas vezes por mês: veja a agenda da Frauenkirche.',
  ],
  ['Dates may change: check the next service with the church.', 'As datas podem mudar: confirme com a igreja o próximo culto.'],
  ['The Thursday service is in Erfurt: Augustinerkirche, Augustinerstraße 10.', 'O culto de quinta é em Erfurt: Augustinerkirche, Augustinerstraße 10.'],
  ['There is no service in August.', 'Em agosto não há culto.'],
  ['Check the exact place with the church.', 'Confirme com a igreja o lugar exato.'],
  [
    'Sunday worship is on Zoom, with services in person only on some dates: see the calendar.',
    'O culto de domingo é pelo Zoom, e só em algumas datas é presencial: veja a agenda.',
  ],
  [
    'For the time being, services are held in the chapel of the Centre Hospitalier, 8 Rue Étienne Gascon.',
    'Por enquanto, os cultos são na capela do Centre Hospitalier, 8 Rue Étienne Gascon.',
  ],
  ['In cold weather, services are held at the Salle Paroissiale, 4 Rue Joseph Pennec.', 'No frio, os cultos são na Salle Paroissiale, 4 Rue Joseph Pennec.'],
  [
    'The church is moving to a new address: check the place and time before you go.',
    'A igreja está mudando de endereço: confirme o lugar e a hora antes de ir.',
  ],
  [
    'Services are on Sundays at 10:30, but not every week: check the date with the church.',
    'O culto é aos domingos às 10h30, mas não toda semana: confirme a data com a igreja.',
  ],
  [
    'There are also services in Avranches (Crypt Chapel, Village du Mont Carmel, Sundays at 16:00) and Cherbourg (Église Évangélique Baptiste, second Sunday at 17:00).',
    'Há também culto em Avranches (Capela da Cripta, Village du Mont Carmel, domingos às 16h) e em Cherbourg (Église Évangélique Baptiste, segundo domingo às 17h).',
  ],
  ['The congregation meets in homes: contact the church for the address.', 'A comunidade se reúne nas casas: peça o endereço à igreja.'],
  ['Check the days and times of services with St Paul’s, Athens.', 'Confirme os dias e horários dos cultos com a St Paul’s, de Atenas.'],
  [
    'Services are on some Sundays, at 10:30 or 18:00: check the date with the church.',
    'Há culto em alguns domingos, às 10h30 ou às 18h: confirme a data com a igreja.',
  ],
  ['Times change between 24 June and 14 September: see the calendar.', 'Os horários mudam entre 24 de junho e 14 de setembro: veja a agenda.'],
  ['The church is closed for the winter and reopens in spring 2027.', 'A igreja está fechada no inverno e reabre na primavera de 2027.'],
  ['This is a summer chaplaincy: check the dates and times with the church.', 'Esta capelania é de verão: confirme as datas e os horários com a igreja.'],
  ['On the first Sunday the service is in the Chapter House.', 'No primeiro domingo, o culto é na Chapter House.'],
  ['On the first Sunday the service is at the CMN chapel, ul. Smoluchowskiego 17.', 'No primeiro domingo, o culto é na capela do CMN, ul. Smoluchowskiego 17.'],
  ['Check the time before you go.', 'Confirme a hora antes de ir.'],
  ['The church website also mentions a 16:00 service: check before you go.', 'O site da igreja fala também de um culto às 16h: confirme antes de ir.'],
  [
    'The church’s historic building, on Voznesensky Lane, is not in use by this congregation.',
    'O templo histórico, na travessa Voznesensky, não está em uso por esta comunidade.',
  ],
  ['On some Sundays the service is at {X1} instead.', 'Em alguns domingos, o culto é em {X1}.'],
  ['Services only on a few Sundays a year.', 'Só há culto em alguns domingos do ano.'],
  ['Services only in summer and at Christmas.', 'Só há culto no verão e no Natal.'],
  ['On the other Sundays the services change from month to month.', 'Nos outros domingos, os cultos mudam de mês para mês.'],
  [
    'There is also a joint service with other churches once a month, on a Sunday at {T1}.',
    'Há também um culto junto com outras igrejas uma vez por mês, num domingo, {T1}.',
  ],
  ['One Sunday a month there is a joint service with another church, at {T1}.', 'Num domingo por mês, há culto junto com outra igreja, {T1}.'],
  ['There is a service every Sunday at {T1}, {T2} or {T3}, depending on the month.', 'Há culto todos os domingos, {T1}, {T2} ou {T3}, conforme o mês.'],
  ['{N1} once a month, on the 3rd or 4th Sunday, at {T1}.', '{N1} uma vez por mês, no 3º ou no 4º domingo, {T1}.'],
  ['{N1} once a month, on a Sunday at {T1}.', '{N1} uma vez por mês, num domingo, {T1}.'],
  ['Services every two weeks on Sundays, at {T1} or {T2}.', 'Culto domingo sim, domingo não, {T1} ou {T2}.'],
  ['There is also {N1} every two weeks {D1}.', 'Há também {N1} {D1}, semana sim, semana não.'],
  ['There is also a service in English once every three months.', 'Há também um culto em inglês a cada três meses.'],
  ['Check the times for the 5th Sunday with the church.', 'Confirme com a igreja os horários do 5º domingo.'],
  ['The service is held with the other churches of the parish.', 'O culto é junto com as outras igrejas da paróquia.'],
  ['There is also a service on the Saturday before the {R1} Sunday of the month, at {T1}.', 'Há também culto no sábado antes do {R1} domingo do mês, {T1}.'],
  ['Services on the Saturday before the {R1} and the {R2} Sunday of the month, at {T1}.', 'Culto no sábado antes do {R1} e do {R2} domingo do mês, {T1}.'],
  ['In the holidays, said Evening Prayer replaces Choral Evensong.', 'Nas férias, a Oração da Tarde sem música substitui a que tem coro.'],
  ['The Sunday evening service is not held every month.', 'O culto de domingo à noite não é todo mês.'],
]

const escaped = (text: string) => text.replace(/[.()?+*[\]^$|]/g, '\\$&')
type Slot = keyof typeof PATTERNS

/** Quem traduz os avisos para uma língua: as frases dela e como ficam as partes que mudam. `name` traduz os nomes de culto. */
export function noteTranslator(sentences: Array<[string, string]>, slotsIn: Slots) {
  const forms = sentences.map(([english, translated]) => {
    const slots: string[] = []
    const pattern = english
      .split(/(\{[A-Z]\d\})/)
      .map((part) => {
        if (!/^\{[A-Z]\d\}$/.test(part)) return escaped(part)
        slots.push(part)
        return `(${PATTERNS[part[1] as Slot]})`
      })
      .join('')
    return { pattern: new RegExp(`^${pattern}$`), slots, translated }
  })

  const sentence = (text: string, name: Translate): string | undefined => {
    for (const { pattern, slots, translated } of forms) {
      const values = pattern.exec(text)?.slice(1)
      if (!values) continue
      const parts = values.map((value, index) => slotsIn[slots[index]![1] as Slot](value, name))
      if (parts.includes(undefined)) continue
      const whole = slots.reduce((result, slot, index) => result.replace(slot, parts[index]!), translated)
      return whole.charAt(0).toUpperCase() + whole.slice(1)
    }
    return undefined
  }

  return (note: string, name: Translate): string | undefined => {
    const text = note.replace(/'/g, '’')
    const parts = text.match(/[^.]+(?:\.\d[^.]*)*(?:\.(?=\s|$)|$)/g)?.map((part) => sentence(part.trim(), name))
    if (parts?.length && !parts.includes(undefined)) return parts.join(' ')
    // Nem todo ponto termina a frase: "ul. Smoluchowskiego".
    return sentence(text, name)
  }
}

/** O aviso em português, frase por frase. */
export const noteInPortuguese = noteTranslator(SENTENCES, PORTUGUESE)
