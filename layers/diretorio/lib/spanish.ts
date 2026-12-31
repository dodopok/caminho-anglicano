/** Os casos do espanhol que não cabem numa tradução palavra por palavra. */

/** "y" vira "e" antes de som de i: "Comunión Anglicana e Iglesia Episcopal". */
export const andBefore = (next: string) => (/^h?[ií](?![eaou])/i.test(next) ? ' e ' : ' y ')
/** "o" vira "u" antes de som de o: "Santa Comunión u Oración de la Mañana". */
export const orBefore = (next: string) => (/^h?[oó]/i.test(next) ? ' u ' : ' o ')

export const joinAnd = (parts: string[]) => {
  const last = parts.at(-1) ?? ''
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${andBefore(last)}${last}` : last
}

const WITH_EL =
  /^(distrito|estado|cabo|condado|país|gran|territorio|valle|vale of|yukón|copperbelt|chocó|quindío|tolima|cauca|magdalena|huila|(meta|atlántico|centro|norte|sur|oeste|nor(este|oeste)|sudeste)$)/i
const WITH_LA = /^(comunidad|provincia|región|isla|costa oeste|alta francia|araucanía)\b/i
const WITH_LOS = /^(territorios|nuevos territorios|países)/i
const WITH_LAS = /^(islas|molucas|laquedivas|orcadas|hébridas)/i

/** "en", com o artigo que o nome do lugar pede: "en el Distrito de Columbia", "en las Islas Baleares", "en Florida". */
export const withPlace = (name: string) =>
  WITH_LOS.test(name) ? 'en los' : WITH_LAS.test(name) ? 'en las' : WITH_LA.test(name) ? 'en la' : WITH_EL.test(name) ? 'en el' : 'en'

const DIOCESE_EL = /^(ártico|caribe|centro|cuerno|estado libre|lago|litoral|monte|norte|sur|este|oeste|occidente|sureste|suroeste|noreste|noroeste)\b|^ártico/i
const DIOCESE_LA = /^(araucanía|república)/i
const DIOCESE_LAS = /^(bahamas|islas)\b/i

/** "Diócesis del Norte de México", "Diócesis de la República Dominicana", "Diócesis de Oxford". */
export const spanishDiocese = (name: string) =>
  `Diócesis ${DIOCESE_EL.test(name) ? 'del' : DIOCESE_LAS.test(name) ? 'de las' : DIOCESE_LA.test(name) ? 'de la' : 'de'} ${name.replace(/ and (\S+)/g, (_, next: string) => andBefore(next) + next)}`

/** Cidades que em espanhol se escrevem de outro jeito. Com a região junto quando há outra de mesmo nome. */
export const SPANISH_CITY_NAMES: Record<string, string> = {
  London: 'Londres',
  Edinburgh: 'Edimburgo',
  'New York': 'Nueva York',
  'New Orleans': 'Nueva Orleans',
  'Philadelphia, PA': 'Filadelfia',
  'Cape Town': 'Ciudad del Cabo',
  Johannesburg: 'Johannesburgo',
  'Kingston and St. Andrew': 'Kingston y St. Andrew',
  'Marseille, Provence-Alpes-Côte d’Azur': 'Marsella',
  'Nice, Provence-Alpes-Côte d’Azur': 'Niza',
  'Avignon, Provence-Alpes-Côte d’Azur': 'Aviñón',
  'Provence, Provence-Alpes-Côte d’Azur': 'Provenza',
  'Bordeaux, Nouvelle-Aquitaine': 'Burdeos',
  'Dordogne, Nouvelle-Aquitaine': 'Dordoña',
  'Strasbourg, Grand Est': 'Estrasburgo',
  'Alsace, Grand Est': 'Alsacia',
  Bretagne: 'Bretaña',
  Normandie: 'Normandía',
  'Nouvelle-Aquitaine': 'Nueva Aquitania',
  Occitanie: 'Occitania',
  'Provence-Alpes-Côte d’Azur': 'Provenza-Alpes-Costa Azul',
  'Seville, Andalucía': 'Sevilla',
  Canarias: 'Islas Canarias',
  Catalunya: 'Cataluña',
  'Comunitat Valenciana': 'Comunidad Valenciana',
  'Illes Balears': 'Islas Baleares',
  'Melaka, Melaka': 'Malaca',
  Tokyo: 'Tokio',
  Kyoto: 'Kioto',
  Seoul: 'Seúl',
  Macau: 'Macao',
  Havana: 'La Habana',
  'Eastern Cape': 'Cabo Oriental',
  'Western Cape': 'Cabo Occidental',
  'Northern Cape': 'Cabo Septentrional',
  'Free State': 'Estado Libre',
}

/** Só nos países sem regiões: Rome da Geórgia e Naples da Flórida ficam como estão. */
export const SPANISH_CAPITALS: Record<string, string> = {
  Giza: 'Guiza',
  Cairo: 'El Cairo',
  Alexandria: 'Alejandría',
  Tunis: 'Túnez',
  Algiers: 'Argel',
  'Addis Ababa': 'Adís Abeba',
  Jerusalem: 'Jerusalén',
  Bethlehem: 'Belén',
  Nazareth: 'Nazaret',
  Amman: 'Amán',
  Aqaba: 'Áqaba',
  Damascus: 'Damasco',
  Aleppo: 'Alepo',
  Baghdad: 'Bagdad',
  Dubai: 'Dubái',
  'Abu Dhabi': 'Abu Dabi',
  Muscat: 'Mascate',
  'Kuwait City': 'Ciudad de Kuwait',
  Paphos: 'Pafos',
  Limassol: 'Limasol',
  Kyrenia: 'Kirenia',
  Dhaka: 'Daca',
  Hanoi: 'Hanói',
  'Ho Chi Minh City': 'Ciudad Ho Chi Minh',
  Accra: 'Acra',
  Khartoum: 'Jartum',
  'Port of Spain': 'Puerto España',
  'Port-au-Prince': 'Puerto Príncipe',
  'Belize City': 'Ciudad de Belice',
  'Panama City': 'Ciudad de Panamá',
  'Guatemala City': 'Ciudad de Guatemala',
  Singapore: 'Singapur',
  // As províncias da Indonésia, que vêm depois da cidade.
  Jakarta: 'Yakarta',
  'Central Java': 'Java Central',
  'East Java': 'Java Oriental',
  'West Java': 'Java Occidental',
  'North Sumatra': 'Sumatra del Norte',
  'South Sumatra': 'Sumatra del Sur',
  'West Sumatra': 'Sumatra Occidental',
  'Riau Islands': 'Islas Riau',
  'Central Kalimantan': 'Kalimantan Central',
  'South Kalimantan': 'Kalimantan del Sur',
  'West Kalimantan': 'Kalimantan Occidental',
  'East and North Kalimantan': 'Kalimantan Oriental y del Norte',
  'Central Sulawesi': 'Célebes Central',
  'North Sulawesi': 'Célebes del Norte',
  'South Sulawesi': 'Célebes del Sur',
  'Southeast Sulawesi': 'Célebes del Sudeste',
  'West Sulawesi': 'Célebes Occidental',
  Maluku: 'Molucas',
  'North Maluku': 'Molucas del Norte',
  'East Nusa Tenggara': 'Nusa Tenggara Oriental',
  'West Nusa Tenggara': 'Nusa Tenggara Occidental',
  Papua: 'Papúa',
  'West Papua': 'Papúa Occidental',
  Rome: 'Roma',
  Milan: 'Milán',
  Naples: 'Nápoles',
  Genoa: 'Génova',
  Florence: 'Florencia',
  Venice: 'Venecia',
  Bologna: 'Bolonia',
  Turin: 'Turín',
  Sicily: 'Sicilia',
  Tuscany: 'Toscana',
  'Lake Como': 'Lago de Como',
  Vienna: 'Viena',
  Salzburg: 'Salzburgo',
  Copenhagen: 'Copenhague',
  Stockholm: 'Estocolmo',
  Gothenburg: 'Gotemburgo',
  Athens: 'Atenas',
  Thessaloniki: 'Tesalónica',
  Corfu: 'Corfú',
  Crete: 'Creta',
  Moscow: 'Moscú',
  'Saint Petersburg': 'San Petersburgo',
  Warsaw: 'Varsovia',
  Kraków: 'Cracovia',
  Prague: 'Praga',
  Bucharest: 'Bucarest',
  Belgrade: 'Belgrado',
  Sofia: 'Sofía',
  Ljubljana: 'Liubliana',
  Tbilisi: 'Tiflis',
  Brussels: 'Bruselas',
  Antwerp: 'Amberes',
  Ghent: 'Gante',
  Bruges: 'Brujas',
  Ostend: 'Ostende',
  Amsterdam: 'Ámsterdam',
  'The Hague': 'La Haya',
  Rotterdam: 'Róterdam',
  Zurich: 'Zúrich',
  Geneva: 'Ginebra',
  Lausanne: 'Lausana',
  Bern: 'Berna',
  Basel: 'Basilea',
  Munich: 'Múnich',
  Cologne: 'Colonia',
  Hamburg: 'Hamburgo',
  Berlin: 'Berlín',
  Frankfurt: 'Fráncfort',
  Istanbul: 'Estambul',
  İzmir: 'Esmirna',
  Tangier: 'Tánger',
  Kyiv: 'Kiev',
  Luxembourg: 'Luxemburgo',
  Valletta: 'La Valeta',
  Monaco: 'Mónaco',
  Reykjavík: 'Reikiavik',
}

type Gender = 'm' | 'f'
const FEMININE: Record<string, string> = { un: 'una', el: 'la', los: 'las', del: 'de la' }

/** Troca "estado" pela palavra do país, com o artigo certo: "en el estado de" vira "en la provincia de". */
export function spanishRegionWord(text: string, [word, gender]: readonly [string, Gender]): string {
  const right = gender === 'f' ? text.replace(/\b(un|el|los|del) estado/g, (_, before: string) => `${FEMININE[before]} estado`) : text
  const plural = /[aeiou]$/.test(word) ? `${word}s` : `${word.replace('ón', 'on')}es`
  // "comunidad autónoma" leva os dois no plural.
  return right.replace(/\bestados\b/g, word.includes(' ') ? word.replace(/(\S+) (\S+)/, '$1es $2s') : plural).replace(/\bestado\b/g, word)
}

/** Como se chama cada parte do país onde não são estados. */
export const SPANISH_REGION_WORDS: Record<string, readonly [string, Gender]> = {
  ES: ['comunidad autónoma', 'f'],
  ...Object.fromEntries('CA ZA AR AO MZ LK KR PH CR CU DO EC ID ZM ZW PK'.split(' ').map((code) => [code, ['provincia', 'f'] as const])),
  JP: ['prefectura', 'f'],
  ...Object.fromEntries('SCT NZ CL FR TZ GH MW UG MM'.split(' ').map((code) => [code, ['región', 'f'] as const])),
  ...Object.fromEntries('VI BS TT'.split(' ').map((code) => [code, ['isla', 'f'] as const])),
  ...Object.fromEntries('ENG WLS IE KE'.split(' ').map((code) => [code, ['condado', 'm'] as const])),
  ...Object.fromEntries('JM BB'.split(' ').map((code) => [code, ['distrito', 'm'] as const])),
  ...Object.fromEntries('UY CO HN HT'.split(' ').map((code) => [code, ['departamento', 'm'] as const])),
}
