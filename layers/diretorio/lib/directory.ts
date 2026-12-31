import type { Answers, Church, CountryPayload, Diocese, Lang, Organization, PrayerBook, Region, Service, Topic } from './types'
import { normalize } from './normalize'

/** Uma igreja ou uma diocese: o que a busca, o mapa e o quiz mostram. */
export interface Item {
  kind: 'church' | 'diocese'
  /** Único no país; é o que fica guardado em "Salvas". */
  key: string
  slug: string
  name: string
  names?: Diocese['names']
  city?: string
  /** Bairro, vila ou distrito. */
  area?: string
  region?: string
  regions: string[]
  lat: number
  lng: number
  organization: string
  services: Service[]
  /** Sem território fixo e fora do mapa. */
  anywhere: boolean
  closed: boolean
  english: boolean
  church?: Church
  diocese?: Diocese
  /** Nome e texto já normalizados, para a busca. */
  nameKey: string
  haystack: string
}

/** Totais do país. Vão prontos na página, porque ela recebe só parte das igrejas. */
export interface Totals {
  items: number
  /** Quantas têm horário de culto. */
  timed: number
  organizations: number
  regions: Record<string, number>
  byOrganization: Record<string, number>
  /** Cidades com mais igrejas: [cidade, estado, quantas]. */
  cities: Array<[string, string, number]>
}

export interface Directory {
  payload: CountryPayload
  lang: Lang
  country: CountryPayload['country']
  regions: Region[]
  /** Onde não há igrejas cadastradas, os itens são as dioceses. */
  byDiocese: boolean
  items: Item[]
  /** As dioceses do país, mesmo onde os itens são as igrejas. */
  dioceseItems: Item[]
  organizations: Map<string, Organization>
  dioceses: Map<string, Diocese>
  books: Map<string, PrayerBook>
  totals: Totals
  /** Boa parte das igrejas daqui já tem horário; sem isso, filtrar por dia e hora esconderia quase todas. */
  hasTimes: boolean
  /** A maioria das igrejas do país tem horário. */
  mostTimes: boolean
  /** Só tem os dados de uma página, e não os do país inteiro. */
  partial: boolean
}

/** Onde o culto em inglês é o comum: dizer isso em algumas igrejas faria parecer que as outras não têm. */
const ENGLISH_SPEAKING = new Set(
  'US CA ENG SCT WLS NIR IE GI AU NZ VI VG AG AI BB BM BS BZ DM FK GD GY JM KN KY LC MS TC TT VC GH GM LR NG SL KE UG ZA ZM ZW BW MW NA SH FJ SB IM JE GG SG PH'.split(
    ' ',
  ),
)

export function churchItem(church: Church): Item {
  return {
    kind: 'church',
    key: church.slug,
    slug: church.slug,
    name: church.name,
    city: church.city,
    area: church.area,
    region: church.region,
    regions: church.region ? [church.region] : [],
    lat: church.lat,
    lng: church.lng,
    organization: church.organization,
    services: (church.services ?? []).filter((service) => service.kind !== 'note'),
    anywhere: Boolean(church.unplaced),
    closed: Boolean(church.closed),
    english: church.languages?.includes('en') ?? false,
    church,
    nameKey: normalize(church.name),
    haystack: normalize([church.name, church.address, church.area, church.city].join(' ')),
  }
}

export function dioceseItem(diocese: Diocese, lang: Lang): Item {
  const located = diocese.lat != null && diocese.lng != null
  return {
    kind: 'diocese',
    key: `diocese:${diocese.slug}`,
    slug: diocese.slug,
    name: diocese.names[lang],
    names: diocese.names,
    city: diocese.city,
    region: diocese.region,
    regions: diocese.regions ?? (diocese.region ? [diocese.region] : []),
    lat: diocese.lat ?? 0,
    lng: diocese.lng ?? 0,
    organization: diocese.organization,
    services: [],
    anywhere: Boolean(diocese.anywhere) || !located,
    closed: false,
    english: false,
    diocese,
    nameKey: normalize(diocese.names[lang]),
    haystack: normalize([diocese.names.pt, diocese.names.en, diocese.city].join(' ')),
  }
}

/** Parte das igrejas com horário a partir da qual os filtros de dia e hora fazem sentido. */
const ENOUGH_TIMES = 0.3
const MOST_TIMES = 0.6

/** As fechadas seguem com página, para avisar quem chega a ela, mas não entram na conta. */
function countTotals(all: Item[], organizations: Map<string, Organization>): Totals {
  const items = all.filter((item) => !item.closed)
  const regions: Record<string, number> = {}
  const byOrganization: Record<string, number> = {}
  const cities = new Map<string, [string, string, number]>()
  for (const item of items) {
    byOrganization[item.organization] = (byOrganization[item.organization] ?? 0) + 1
    for (const region of item.regions) regions[region] = (regions[region] ?? 0) + 1
    if (!item.city) continue
    const id = `${normalize(item.city)}|${item.region ?? ''}`
    const entry = cities.get(id) ?? [item.city, item.region ?? '', 0]
    entry[2]++
    cities.set(id, entry)
  }
  return {
    items: items.length,
    timed: items.filter((item) => item.services.length > 0).length,
    organizations: Object.keys(byOrganization).filter((slug) => !organizations.get(slug)?.independent).length,
    regions,
    byOrganization,
    cities: [...cities.values()].sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0])),
  }
}

export function createDirectory(payload: CountryPayload, lang: Lang, totals?: Totals): Directory {
  const byDiocese = payload.country.coverage === 2
  const dioceseItems = payload.dioceses.map((diocese) => dioceseItem(diocese, lang))
  const items = byDiocese ? dioceseItems : payload.churches.map(churchItem)
  const organizations = new Map(payload.organizations.map((organization) => [organization.slug, organization]))
  // Quem busca pelo nome da jurisdição ou do estado também acha as igrejas dali.
  const extra = new Map<string, string>([
    ...payload.organizations.map((organization): [string, string] => [organization.slug, normalize([organization.names.pt, organization.acronym].join(' '))]),
    ...payload.regions.map((region): [string, string] => [`region:${region.code}`, normalize([region.names.pt, region.names.en, region.code].join(' '))]),
  ])
  const total = totals ?? countTotals(items, organizations)
  if (ENGLISH_SPEAKING.has(payload.country.code)) for (const item of items) item.english = false
  for (const item of items) item.haystack = [item.haystack, extra.get(item.organization), extra.get(`region:${item.region}`)].filter(Boolean).join(' ')
  return {
    payload,
    lang,
    country: payload.country,
    regions: payload.regions,
    byDiocese,
    items,
    dioceseItems,
    hasTimes: total.timed >= total.items * ENOUGH_TIMES && total.timed > 0,
    mostTimes: total.timed >= total.items * MOST_TIMES && total.timed > 0,
    organizations,
    dioceses: new Map(payload.dioceses.map((diocese) => [diocese.slug, diocese])),
    books: new Map(payload.books.map((book) => [book.code, book])),
    totals: total,
    partial: Boolean(totals),
  }
}

const complete = new WeakMap<CountryPayload, Partial<Record<Lang, Directory>>>()

/** Diretório do país inteiro, montado uma vez para cada idioma. */
export function fullDirectory(payload: CountryPayload, lang: Lang): Directory {
  const byLang = complete.get(payload) ?? {}
  complete.set(payload, byLang)
  return (byLang[lang] ??= createDirectory(payload, lang))
}

export const organizationName = (organization: Organization | undefined, lang: Lang) => organization?.names[lang] ?? ''

const WITH_THE =
  /^(arctic|bahamas|carolinas|central gulf|central states|great lakes|dominican republic|free state|horn of africa|living word|mid-atlantic|north eastern caribbean|northern territory|rio grande|rocky|south$|southeast \(|southwest$|upper midwest|western gulf|windward islands)/i
const MASCULINE =
  /^(alabama|alasca|arizona|arkansas|ártico|caribe|centro|chifre|colorado|egito|equador|estado|haiti|havaí|japão|kansas|kentucky|lago\b|leste|lesoto|litoral|maine|mississippi|missouri|monte\b|noroeste|norte|oeste|panamá|paraguai|peru|rio|sudeste|sudoeste|sul|tennessee|texas|uruguai|yukon|zimbábue)/i
const FEMININE =
  /^(araucanía|argentina|bolívia|califórnia|carolina|colômbia|colúmbia|costa rica|flórida|gâmbia|geórgia|guatemala|guiana|ilha|libéria|luisiana|manicalândia|matabelelândia|melanésia|micronésia|namíbia|nicarágua|pensilvânia|república|tanganica|tasmânia|venezuela|virgínia|zâmbia)/i
const PLURAL = /^(bahamas|ilhas)\b/i

/** "Diocese do Recife" já diz tudo; de "Oxford" sozinho ninguém saberia que é uma diocese. */
export function dioceseFullName(name: string, lang: Lang): string {
  if (/dioces|distrito|região|churches|convocação|territory of|área missionária|missionary area/i.test(name)) return name
  if (lang === 'en') return `Diocese of ${WITH_THE.test(name) ? 'the ' : ''}${name}`
  return `Diocese ${PLURAL.test(name) ? 'das' : MASCULINE.test(name) ? 'do' : FEMININE.test(name) ? 'da' : 'de'} ${name.replaceAll(' and ', ' e ')}`
}

/** Nome curto: "IEAB", "Church of England". */
export const organizationShort = (organization: Organization | undefined, lang: Lang) =>
  organization?.short?.[lang] ?? organization?.acronym ?? organizationName(organization, lang)

export function regionName(directory: Directory, code: string | undefined, lang: Lang): string {
  return directory.regions.find((region) => region.code === code)?.names[lang] ?? code ?? ''
}

/** Nomes que em português se escrevem de outro jeito. */
const PORTUGUESE_CITY_NAMES: Record<string, string> = {
  London: 'Londres',
  Edinburgh: 'Edimburgo',
  'New York': 'Nova York',
  'Cape Town': 'Cidade do Cabo',
  Johannesburg: 'Joanesburgo',
  'Kingston and St. Andrew': 'Kingston e St. Andrew',
  Pretoria: 'Pretória',
  'Ciudad de México': 'Cidade do México',
  'Marseille, Provence-Alpes-Côte d’Azur': 'Marselha',
  'Strasbourg, Grand Est': 'Estrasburgo',
  'Dordogne, Nouvelle-Aquitaine': 'Dordonha',
  'Provence, Provence-Alpes-Côte d’Azur': 'Provença',
  'Alsace, Grand Est': 'Alsácia',
  'Madrid, Madrid': 'Madri',
  'Seville, Andalucía': 'Sevilha',
  'Mallorca, Illes Balears': 'Maiorca',
  'Melaka, Melaka': 'Malaca',
  Tokyo: 'Tóquio',
  Kyoto: 'Quioto',
  Seoul: 'Seul',
  'Hong Kong Island': 'Ilha de Hong Kong',
  'New Territories': 'Novos Territórios',
  'North Chungcheong': 'Chungcheong do Norte',
  'South Chungcheong': 'Chungcheong do Sul',
  'North Gyeongsang': 'Gyeongsang do Norte',
  'South Gyeongsang': 'Gyeongsang do Sul',
  'North Jeolla': 'Jeolla do Norte',
  'South Jeolla': 'Jeolla do Sul',
  Jakarta: 'Jacarta',
  Karachi: 'Carachi',
  Khartoum: 'Cartum',
  'Khartoum North': 'Cartum do Norte',
  'Port Sudan': 'Porto Sudão',
  Nairobi: 'Nairóbi',
  Mombasa: 'Mombaça',
  Accra: 'Acra',
  'Greater Accra': 'Grande Acra',
  Kampala: 'Campala',
  Lusaka: 'Lusaca',
  Manicaland: 'Manicalândia',
  'Mashonaland Central': 'Mashonalândia Central',
  'Mashonaland East': 'Mashonalândia Oriental',
  'Mashonaland West': 'Mashonalândia Ocidental',
  'Matabeleland North': 'Matabelelândia do Norte',
  'Matabeleland South': 'Matabelelândia do Sul',
  'Federal Capital Territory': 'Território da Capital Federal',
  'New Delhi': 'Nova Délhi',
  Kolkata: 'Calcutá',
  Bengaluru: 'Bangalore',
  Gujarat: 'Guzerate',
  Rajasthan: 'Rajastão',
  'West Bengal': 'Bengala Ocidental',
  'Jammu and Kashmir': 'Jammu e Caxemira',
  'Andaman and Nicobar Islands': 'Ilhas Andamão e Nicobar',
  Nagaland: 'Nagalândia',
}

/** Só nos países sem regiões: Rome da Geórgia, Naples da Flórida e Moscow do Idaho ficam como estão. */
const PORTUGUESE_CAPITALS: Record<string, string> = {
  // A região vem sozinha; a cidade de Delhi, em Ontário, fica como está.
  Delhi: 'Délhi',
  Dakar: 'Dacar',
  Monrovia: 'Monróvia',
  Giza: 'Gizé',
  'Port Said': 'Porto Said',
  Tunis: 'Túnis',
  Algiers: 'Argel',
  'Addis Ababa': 'Adis Abeba',
  Jerusalem: 'Jerusalém',
  Nazareth: 'Nazaré',
  Jaffa: 'Jafa',
  Amman: 'Amã',
  Beirut: 'Beirute',
  Baghdad: 'Bagdá',
  Muscat: 'Mascate',
  'Kuwait City': 'Cidade do Kuwait',
  Nicosia: 'Nicósia',
  Paphos: 'Pafos',
  Kyrenia: 'Cirênia',
  Dhaka: 'Daca',
  Bangkok: 'Bangcoc',
  Hanoi: 'Hanói',
  'Ho Chi Minh City': 'Cidade de Ho Chi Minh',
  'Panama City': 'Cidade do Panamá',
  'Guatemala City': 'Cidade da Guatemala',
  Asunción: 'Assunção',
  // As províncias da Indonésia, que vêm depois da cidade.
  'Central Java': 'Java Central',
  'East Java': 'Java Oriental',
  'West Java': 'Java Ocidental',
  'North Sumatra': 'Sumatra do Norte',
  'South Sumatra': 'Sumatra do Sul',
  'West Sumatra': 'Sumatra Ocidental',
  'Riau Islands': 'Ilhas Riau',
  'Central Kalimantan': 'Kalimantan Central',
  'South Kalimantan': 'Kalimantan do Sul',
  'West Kalimantan': 'Kalimantan Ocidental',
  'East and North Kalimantan': 'Kalimantan Oriental e do Norte',
  'Central Sulawesi': 'Sulawesi Central',
  'North Sulawesi': 'Sulawesi do Norte',
  'South Sulawesi': 'Sulawesi do Sul',
  'Southeast Sulawesi': 'Sulawesi do Sudeste',
  'West Sulawesi': 'Sulawesi Ocidental',
  Maluku: 'Molucas',
  'North Maluku': 'Molucas do Norte',
  'East Nusa Tenggara': 'Nusa Tenggara Oriental',
  'West Nusa Tenggara': 'Nusa Tenggara Ocidental',
  'West Papua': 'Papua Ocidental',
  Rome: 'Roma',
  Milan: 'Milão',
  Naples: 'Nápoles',
  Genoa: 'Gênova',
  Florence: 'Florença',
  Venice: 'Veneza',
  Padua: 'Pádua',
  Bologna: 'Bolonha',
  Turin: 'Turim',
  Sicily: 'Sicília',
  Tuscany: 'Toscana',
  'Lake Como': 'Lago de Como',
  Vienna: 'Viena',
  Salzburg: 'Salzburgo',
  Copenhagen: 'Copenhague',
  Stockholm: 'Estocolmo',
  Gothenburg: 'Gotemburgo',
  Athens: 'Atenas',
  Thessaloniki: 'Tessalônica',
  Crete: 'Creta',
  Moscow: 'Moscou',
  'Saint Petersburg': 'São Petersburgo',
  Warsaw: 'Varsóvia',
  Kraków: 'Cracóvia',
  Prague: 'Praga',
  Bucharest: 'Bucareste',
  Budapest: 'Budapeste',
  Belgrade: 'Belgrado',
  Sofia: 'Sófia',
  Ljubljana: 'Liubliana',
  Brussels: 'Bruxelas',
  Antwerp: 'Antuérpia',
  Ghent: 'Gante',
  Amsterdam: 'Amsterdã',
  'The Hague': 'Haia',
  Rotterdam: 'Roterdã',
  Zurich: 'Zurique',
  Geneva: 'Genebra',
  Bern: 'Berna',
  Basel: 'Basileia',
  Munich: 'Munique',
  Cologne: 'Colônia',
  Hamburg: 'Hamburgo',
  Berlin: 'Berlim',
  Istanbul: 'Istambul',
  İzmir: 'Esmirna',
  Ankara: 'Ancara',
  Tangier: 'Tânger',
  Kyiv: 'Kiev',
  Helsinki: 'Helsinque',
  Luxembourg: 'Luxemburgo',
  Valletta: 'Valeta',
  Monaco: 'Mônaco',
  Reykjavík: 'Reykjavik',
  Singapore: 'Singapura',
}

/** Como o lugar se chama na língua dali, para quem digita assim. */
const LOCAL_CITY_NAMES: Record<string, string> = {
  Antwerp: 'Antwerpen Anvers',
  Athens: 'Athina',
  Basel: 'Bâle',
  Belgrade: 'Beograd',
  Bern: 'Berne',
  Bruges: 'Brugge',
  Brussels: 'Bruxelles Brussel',
  Bucharest: 'București',
  Cologne: 'Köln',
  Corfu: 'Kerkyra',
  Crete: 'Kriti',
  Florence: 'Firenze',
  Geneva: 'Genève Genf',
  Genoa: 'Genova',
  Ghent: 'Gent Gand',
  Gothenburg: 'Göteborg',
  Kyiv: 'Kiev',
  Milan: 'Milano',
  Moscow: 'Moskva',
  Munich: 'München',
  Naples: 'Napoli',
  Nuremberg: 'Nürnberg',
  Ostend: 'Oostende Ostende',
  Padua: 'Padova',
  Prague: 'Praha',
  Rome: 'Roma',
  Sicily: 'Sicilia',
  Tangier: 'Tanger',
  Turin: 'Torino',
  Tuscany: 'Toscana',
  Venice: 'Venezia',
  Vienna: 'Wien',
  Warsaw: 'Warszawa',
  Ypres: 'Ieper',
  'Mallorca, Illes Balears': 'Majorca',
  'Menorca, Illes Balears': 'Minorca',
  'Seville, Andalucía': 'Sevilla',
  'George Town, Penang': 'Penang Pinang',
  'Melaka, Melaka': 'Malacca',
  'Mbanza Kongo, Zaire': 'Mbanza-Congo',
  Taipei: 'Taibei',
  'New Taipei': 'Xinbei',
  Keelung: 'Jilong',
  Zhubei: 'Hsinchu',
  Taichung: 'Taizhong',
  Chiayi: 'Jiayi',
  Kaohsiung: 'Gaoxiong',
  Pingtung: 'Pingdong',
  Hualien: 'Hualian',
  'Busan, Busan': 'Pusan',
  'Cheonan, South Chungcheong': 'Chonan',
  'Cheongju, North Chungcheong': 'Chongju',
  'Chuncheon, Gangwon': 'Chunchon',
  'Daegu, Daegu': 'Taegu',
  'Daejeon, Daejeon': 'Taejon',
  'Ganghwa, Incheon': 'Kanghwa',
  'Gangneung, Gangwon': 'Kangnung',
  'Gwangju, Gwangju': 'Kwangju',
  'Gyeongju, North Gyeongsang': 'Kyongju',
  'Incheon, Incheon': 'Inchon',
  'Jeju, Jeju': 'Cheju',
  'Suwon, Gyeonggi': 'Suweon',
  Macau: 'Macao',
  'Havana, Havana': 'La Habana|Habana',
  'Panama City': 'Ciudad de Panamá|Panamá',
  'Guatemala City': 'Ciudad de Guatemala|Guatemala',
  'Puerto Cabezas': 'Bilwi',
  'Yangon, Yangon': 'Rangoon Rangum',
  'Mawlamyine, Mon': 'Moulmein',
  'Pathein, Ayeyarwady': 'Bassein',
  'Bago, Bago': 'Pegu',
  'Pyin Oo Lwin, Mandalay': 'Maymyo',
  Dhaka: 'Dacca',
  Chittagong: 'Chattogram',
  Barishal: 'Barisal',
  'Nakhon Ratchasima': 'Korat',
  'Ho Chi Minh City': 'Saigon',
  Nicosia: 'Lefkosia Lefkoşa',
  Limassol: 'Lemesos',
  Kyrenia: 'Girne',
  Famagusta: 'Gazimağusa Ammochostos',
  Acre: 'Akko Akka',
  Jaffa: 'Yafo Yaffa',
  Ahmadi: 'Al Ahmadi|Al-Ahmadi',
  'Sint Nicolaas': 'San Nicolas|San Nicolaas',
  Bengaluru: 'Bangalore',
  Chennai: 'Madras',
  Mumbai: 'Bombay Bombaim',
  Kolkata: 'Calcutta',
  Thiruvananthapuram: 'Trivandrum',
  Kochi: 'Cochin Cochim',
  Kozhikode: 'Calicut',
  Mysuru: 'Mysore',
  Mangaluru: 'Mangalore',
  Tiruchirappalli: 'Trichy Tiruchi',
  Puducherry: 'Pondicherry',
  Thrissur: 'Trichur',
  Kollam: 'Quilon',
  Alappuzha: 'Alleppey',
  Kannur: 'Cannanore',
  Shimla: 'Simla',
  Varanasi: 'Benares',
  Prayagraj: 'Allahabad',
  Pune: 'Poona',
  Vadodara: 'Baroda',
  Visakhapatnam: 'Vizag',
  Udhagamandalam: 'Ooty Ootacamund',
  Thoothukudi: 'Tuticorin',
}

const portugueseCity = (name: string, region?: string) =>
  name === 'London' && region && region !== name
    ? name
    : PORTUGUESE_CITY_NAMES[`${name}, ${region}`] || (!region && PORTUGUESE_CAPITALS[name]) || PORTUGUESE_CITY_NAMES[name] || name

/** London de Ontário e a do Kentucky continuam "London": só a da Inglaterra é "Londres". */
export const cityName = (name: string, lang: Lang, region?: string) => (lang === 'pt' ? portugueseCity(name, region) : name)

/** Países em ordem alfabética na língua da página: África do Sul vem no A. */
export function byCountryName(lang: Lang) {
  const { compare } = new Intl.Collator(lang)
  return (a: { names: Record<Lang, string> }, b: { names: Record<Lang, string> }) => compare(a.names[lang], b.names[lang])
}

/** Outros jeitos de escrever o lugar, já normalizados: "Roma" e "Firenze" acham Rome e Florence. */
export function cityAliases(name: string, region?: string): string[] {
  const local = LOCAL_CITY_NAMES[region ? `${name}, ${region}` : name]
  const portuguese = portugueseCity(name, region)
  // Nome com espaço dentro: "La Habana|Habana".
  return [...(portuguese === name ? [] : [portuguese]), ...(local?.split(local.includes('|') ? '|' : ' ') ?? [])].map(normalize)
}

/** Regiões que ninguém escreve depois da cidade: as províncias do Sri Lanka ("Colombo, Western") e a capital que é uma província só dela. */
const SILENT_REGIONS = new Set([
  'Central',
  'Eastern',
  'North Central',
  'North Western',
  'Northern',
  'Sabaragamuwa',
  'Southern',
  'Uva',
  'Western',
  'Cidade de Maputo',
  'North-Western',
  'Upper East',
  'Upper West',
  'Western and Western North',
  'Volta and Oti',
  'Ahafo, Bono and Bono East',
  'Northern, North East and Savannah',
  'Mbeya and Songwe',
])

/** A região como vem depois da cidade. "London" é cidade e condado, e Kingston fica em "Kingston and St. Andrew": o nome não se repete. */
export const regionAfter = (city = '', region = '') => (city && (region === city || region.startsWith(`${city} `) || SILENT_REGIONS.has(region)) ? '' : region)

export function cityLabel(item: Pick<Item, 'city' | 'region'>, directory: Directory, unknown: string): string {
  const region = item.region === directory.country.code ? '' : regionAfter(item.city, item.region)
  if (!item.city) return [region, unknown].filter(Boolean).join(' · ')
  const city = cityName(item.city, directory.lang, item.region)
  return region ? `${city}, ${cityName(region, directory.lang)}` : city
}

/**
 * Respostas de um item, da mais próxima para a mais geral: a própria igreja, a
 * diocese e a jurisdição, sempre dizendo de quem é. Quando a jurisdição responde
 * "varia por diocese" e sabemos a diocese, não sabemos a resposta, e dizemos isso.
 * A tradição não desce da jurisdição: numa província inteira convivem várias, e a da
 * maioria não diz como é esta igreja. Só no Brasil, onde uma pessoa conferiu cada perfil.
 */
const TRADITION_FROM_ORGANIZATION = new Set(['BR'])
export function answersOf(item: Item, directory: Directory): Answers {
  const diocese = item.diocese ?? directory.dioceses.get(item.church?.diocese ?? '')
  const general = directory.organizations.get(item.organization)?.answers ?? {}
  const pick = <T extends Topic>(topic: T): Answers[T] => {
    const own = item.church?.answers?.[topic]
    if (own?.value) return { ...own, level: 'church' }
    const local = diocese?.answers?.[topic]
    if (local) return { ...local, level: 'diocese' }
    const inherited = general[topic]
    if (topic === 'tradition' && !TRADITION_FROM_ORGANIZATION.has(directory.country.code)) return undefined
    if (!inherited || (diocese && inherited.value === 'varies')) return undefined
    return { ...inherited, level: 'organization' }
  }
  return {
    tradition: pick('tradition'),
    worship: pick('worship'),
    emphasis: pick('emphasis'),
    ordination: pick('ordination'),
    marriage: pick('marriage'),
  }
}

/**
 * O que a diocese ou a jurisdição de uma igreja afirma, sem o que a própria igreja diz.
 * "Varia por diocese" fica à mostra quando não achamos a posição da diocese.
 */
export function answersAround(item: Item, directory: Directory): Answers {
  const around = answersOf(item.church ? { ...item, church: { ...item.church, answers: undefined } } : item, directory)
  const general = directory.organizations.get(item.organization)?.answers.ordination
  if (around.ordination?.value || general?.value !== 'varies') return around
  return { ...around, ordination: { ...general, level: 'organization' } }
}

/** Jurisdições em ordem de tamanho; as independentes ficam por último. */
export function sortedOrganizations(directory: Directory): Organization[] {
  const count = (organization: Organization) => directory.totals.byOrganization[organization.slug] ?? 0
  return [...directory.organizations.values()].sort((a, b) => Number(a.independent ?? 0) - Number(b.independent ?? 0) || count(b) - count(a))
}

/** O perfil foi pesquisado, mas ninguém o conferiu ainda. */
export const underReview = (answers: Answers) => Object.values(answers).some((answer) => answer?.status === 'proposed')
