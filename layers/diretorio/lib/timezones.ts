/** Fuso do aparelho → país do diretório, com os nomes antigos que alguns navegadores ainda usam. Quem não está aqui começa no país padrão da língua. */
export const COUNTRY_TIMEZONES: Record<string, string> = {
  BR: 'America/Sao_Paulo America/Recife America/Fortaleza America/Bahia America/Belem America/Manaus America/Cuiaba America/Campo_Grande America/Maceio America/Porto_Velho America/Boa_Vista America/Rio_Branco America/Araguaina America/Santarem America/Noronha America/Eirunepe',
  PT: 'Europe/Lisbon Atlantic/Madeira Atlantic/Azores',
  US: 'America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Anchorage America/Detroit America/Boise America/Indiana/Indianapolis America/Kentucky/Louisville Pacific/Honolulu America/Kentucky/Monticello America/Indiana/Vincennes America/Indiana/Winamac America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Indiana/Tell_City America/Indiana/Knox America/Menominee America/North_Dakota/Center America/North_Dakota/New_Salem America/North_Dakota/Beulah America/Juneau America/Sitka America/Metlakatla America/Yakutat America/Nome America/Adak America/Indianapolis America/Louisville',
  ENG: 'Europe/London',
  IE: 'Europe/Dublin Europe/Belfast',
  CA: 'America/Toronto America/Vancouver America/Edmonton America/Winnipeg America/Halifax America/St_Johns America/Regina America/Montreal America/Moncton America/Glace_Bay America/Goose_Bay America/Thunder_Bay America/Whitehorse America/Yellowknife America/Iqaluit America/Blanc-Sablon America/Atikokan America/Resolute America/Rankin_Inlet America/Swift_Current America/Cambridge_Bay America/Inuvik America/Creston America/Dawson_Creek America/Fort_Nelson America/Dawson',
  AU: 'Australia/Lord_Howe Australia/Hobart Australia/Melbourne Australia/Sydney Australia/Broken_Hill Australia/Brisbane Australia/Lindeman Australia/Adelaide Australia/Darwin Australia/Perth Australia/Eucla',
  NZ: 'Pacific/Auckland Pacific/Chatham',
  ZA: 'Africa/Johannesburg',
  AO: 'Africa/Luanda',
  MZ: 'Africa/Maputo',
  NG: 'Africa/Lagos',
  KE: 'Africa/Nairobi',
  UG: 'Africa/Kampala',
  RW: 'Africa/Kigali',
  BI: 'Africa/Bujumbura',
  CD: 'Africa/Kinshasa Africa/Lubumbashi',
  CG: 'Africa/Brazzaville',
  TZ: 'Africa/Dar_es_Salaam',
  SS: 'Africa/Juba',
  SD: 'Africa/Khartoum',
  ZM: 'Africa/Lusaka',
  ZW: 'Africa/Harare',
  MW: 'Africa/Blantyre',
  BW: 'Africa/Gaborone',
  GH: 'Africa/Accra',
  GN: 'Africa/Conakry',
  SL: 'Africa/Freetown',
  LR: 'Africa/Monrovia',
  GM: 'Africa/Banjul',
  CM: 'Africa/Douala',
  SN: 'Africa/Dakar',
  CV: 'Atlantic/Cape_Verde',
  MG: 'Indian/Antananarivo',
  MU: 'Indian/Mauritius',
  SC: 'Indian/Mahe',
  NA: 'Africa/Windhoek',
  LS: 'Africa/Maseru',
  SZ: 'Africa/Mbabane',
  EG: 'Africa/Cairo',
  DZ: 'Africa/Algiers',
  TN: 'Africa/Tunis',
  LY: 'Africa/Tripoli',
  ET: 'Africa/Addis_Ababa',
  ER: 'Africa/Asmara Africa/Asmera',
  DJ: 'Africa/Djibouti',
  SO: 'Africa/Mogadishu',
  IL: 'Asia/Jerusalem',
  PS: 'Asia/Gaza Asia/Hebron',
  JO: 'Asia/Amman',
  LB: 'Asia/Beirut',
  SY: 'Asia/Damascus',
  CY: 'Asia/Nicosia Asia/Famagusta',
  IR: 'Asia/Tehran',
  IQ: 'Asia/Baghdad',
  KW: 'Asia/Kuwait',
  BH: 'Asia/Bahrain',
  QA: 'Asia/Qatar',
  AE: 'Asia/Dubai',
  OM: 'Asia/Muscat',
  YE: 'Asia/Aden',
  SA: 'Asia/Riyadh',
  IN: 'Asia/Kolkata Asia/Calcutta',
  PK: 'Asia/Karachi',
  BD: 'Asia/Dhaka',
  LK: 'Asia/Colombo',
  MM: 'Asia/Yangon Asia/Rangoon',
  SG: 'Asia/Singapore',
  MY: 'Asia/Kuala_Lumpur Asia/Kuching',
  BN: 'Asia/Brunei',
  TH: 'Asia/Bangkok',
  VN: 'Asia/Ho_Chi_Minh Asia/Saigon',
  KH: 'Asia/Phnom_Penh',
  LA: 'Asia/Vientiane',
  ID: 'Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Jayapura',
  NP: 'Asia/Kathmandu Asia/Katmandu',
  HK: 'Asia/Hong_Kong',
  MO: 'Asia/Macau Asia/Macao',
  TW: 'Asia/Taipei',
  JP: 'Asia/Tokyo',
  KR: 'Asia/Seoul',
  PH: 'Asia/Manila',
  SB: 'Pacific/Guadalcanal',
  VU: 'Pacific/Efate',
  NC: 'Pacific/Noumea',
  PG: 'Pacific/Port_Moresby Pacific/Bougainville',
  FJ: 'Pacific/Fiji',
  TO: 'Pacific/Tongatapu',
  WS: 'Pacific/Apia',
  AS: 'Pacific/Pago_Pago Pacific/Samoa',
  GU: 'Pacific/Guam',
  MP: 'Pacific/Saipan',
  SH: 'Atlantic/St_Helena',
  CI: 'Africa/Abidjan',
  CK: 'Pacific/Rarotonga',
  JM: 'America/Jamaica',
  KY: 'America/Cayman',
  BB: 'America/Barbados',
  AW: 'America/Aruba',
  TC: 'America/Grand_Turk',
  TT: 'America/Port_of_Spain',
  BS: 'America/Nassau',
  GY: 'America/Guyana',
  BZ: 'America/Belize',
  AG: 'America/Antigua',
  GD: 'America/Grenada',
  LC: 'America/St_Lucia',
  VC: 'America/St_Vincent',
  DM: 'America/Dominica',
  KN: 'America/St_Kitts',
  CR: 'America/Costa_Rica',
  SV: 'America/El_Salvador',
  GT: 'America/Guatemala',
  NI: 'America/Managua',
  PA: 'America/Panama',
  MX: 'America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros America/Chihuahua America/Ciudad_Juarez America/Ojinaga America/Mazatlan America/Bahia_Banderas America/Hermosillo America/Tijuana',
  CU: 'America/Havana',
  HT: 'America/Port-au-Prince',
  DO: 'America/Santo_Domingo',
  HN: 'America/Tegucigalpa',
  CO: 'America/Bogota',
  EC: 'America/Guayaquil Pacific/Galapagos',
  VE: 'America/Caracas',
  PR: 'America/Puerto_Rico',
  VI: 'America/St_Thomas',
  CL: 'America/Santiago America/Coyhaique America/Punta_Arenas Pacific/Easter',
  AR: 'America/Argentina/Buenos_Aires America/Argentina/Cordoba America/Argentina/Salta America/Argentina/Jujuy America/Argentina/Tucuman America/Argentina/Catamarca America/Argentina/La_Rioja America/Argentina/San_Juan America/Argentina/Mendoza America/Argentina/San_Luis America/Argentina/Rio_Gallegos America/Argentina/Ushuaia America/Buenos_Aires America/Cordoba America/Mendoza',
  BO: 'America/La_Paz',
  PY: 'America/Asuncion',
  PE: 'America/Lima',
  UY: 'America/Montevideo',
  BM: 'Atlantic/Bermuda',
  FK: 'Atlantic/Stanley',
  ES: 'Europe/Madrid Africa/Ceuta Atlantic/Canary',
  IM: 'Europe/Isle_of_Man',
  JE: 'Europe/Jersey',
  GG: 'Europe/Guernsey',
  FR: 'Europe/Paris',
  DE: 'Europe/Berlin Europe/Busingen',
  IT: 'Europe/Rome',
  BE: 'Europe/Brussels',
  NL: 'Europe/Amsterdam',
  LU: 'Europe/Luxembourg',
  CH: 'Europe/Zurich',
  AT: 'Europe/Vienna',
  DK: 'Europe/Copenhagen',
  NO: 'Europe/Oslo',
  SE: 'Europe/Stockholm',
  FI: 'Europe/Helsinki',
  IS: 'Atlantic/Reykjavik',
  EE: 'Europe/Tallinn',
  LV: 'Europe/Riga',
  PL: 'Europe/Warsaw',
  CZ: 'Europe/Prague',
  HU: 'Europe/Budapest',
  RO: 'Europe/Bucharest',
  BG: 'Europe/Sofia',
  RS: 'Europe/Belgrade',
  SI: 'Europe/Ljubljana',
  GR: 'Europe/Athens',
  MT: 'Europe/Malta',
  TR: 'Europe/Istanbul',
  UA: 'Europe/Simferopol Europe/Kyiv Europe/Kiev',
  RU: 'Europe/Moscow Europe/Samara Asia/Yekaterinburg Asia/Novosibirsk Asia/Vladivostok',
  MC: 'Europe/Monaco',
  AD: 'Europe/Andorra',
  GE: 'Asia/Tbilisi',
  GI: 'Europe/Gibraltar',
  MA: 'Africa/Casablanca',
}

export const countryOfTimezone = (timezone: string): string | undefined =>
  Object.keys(COUNTRY_TIMEZONES).find((code) => COUNTRY_TIMEZONES[code]!.split(' ').includes(timezone))

const US_ZONES: Record<string, string> = Object.fromEntries(
  Object.entries({
    'America/Chicago': 'AL AR IA IL KS LA MN MO MS ND NE OK SD TN TX WI',
    'America/Denver': 'CO ID MT NM UT WY',
    'America/Phoenix': 'AZ',
    'America/Los_Angeles': 'CA NV OR WA',
    'America/Anchorage': 'AK',
    'Pacific/Honolulu': 'HI',
  }).flatMap(([zone, states]) => states.split(' ').map((state) => [state, zone])),
)

/** Estados cortados por dois fusos: a longitude decide. Perto da linha pode errar, mas o horário do culto é sempre o local. */
function usZone(region: string, lat: number, lng: number): string {
  if (region === 'FL' && lng < -85) return 'America/Chicago'
  if (region === 'KY' && lng < -86) return 'America/Chicago'
  if (region === 'IN' && lng < -86.8 && (lat > 41 || lat < 38.5)) return 'America/Chicago'
  if (region === 'TN' && lng > -85.4) return 'America/New_York'
  if (region === 'TX' && lng < -104.9) return 'America/Denver'
  if ((region === 'SD' || region === 'NE') && lng < -101) return 'America/Denver'
  if (region === 'ID' && lat > 45.5) return 'America/Los_Angeles'
  return US_ZONES[region] ?? 'America/New_York'
}

const CA_ZONES: Record<string, string> = {
  BC: 'America/Vancouver',
  YT: 'America/Whitehorse',
  AB: 'America/Edmonton',
  NT: 'America/Edmonton',
  SK: 'America/Regina',
  MB: 'America/Winnipeg',
  NB: 'America/Halifax',
  NS: 'America/Halifax',
  PE: 'America/Halifax',
  NL: 'America/St_Johns',
}

function caZone(region: string, lat: number, lng: number): string {
  if (region === 'ON' && lng < -90) return 'America/Winnipeg'
  if (region === 'NU' && lng < -102) return 'America/Edmonton'
  if (region === 'NU' && lng < -85) return 'America/Winnipeg'
  if (region === 'BC' && (lng > -117 || (lat > 55 && lng > -122))) return 'America/Edmonton'
  if (region === 'NL' && lat > 52.6) return 'America/Halifax' // Labrador, menos a costa sul
  return CA_ZONES[region] ?? 'America/Toronto'
}

const AU_ZONES: Record<string, string> = {
  WA: 'Australia/Perth',
  SA: 'Australia/Adelaide',
  NT: 'Australia/Darwin',
  QLD: 'Australia/Brisbane',
  VIC: 'Australia/Melbourne',
  TAS: 'Australia/Hobart',
}

function auZone(region: string, _lat: number, lng: number): string {
  if (region === 'NSW' && lng < 142.2) return 'Australia/Broken_Hill'
  if (region === 'NSW' && lng > 160) return 'Pacific/Norfolk'
  return AU_ZONES[region] ?? 'Australia/Sydney'
}

const MX_ZONES: Record<string, string> = {
  'Baja California': 'America/Tijuana',
  'Baja California Sur': 'America/Mazatlan',
  Sonora: 'America/Hermosillo',
  Sinaloa: 'America/Mazatlan',
  Nayarit: 'America/Mazatlan',
  'Quintana Roo': 'America/Cancun',
  Chihuahua: 'America/Chihuahua',
}

/** As cidades junto à fronteira seguem o horário dos Estados Unidos. */
function mxZone(region: string, lat: number, lng: number): string {
  if (region === 'Chihuahua' && lat > 31 && lng < -105.5) return 'America/Ciudad_Juarez'
  if ((region === 'Tamaulipas' && lat > 25.7) || (region === 'Coahuila' && lat > 28.2) || (region === 'Nuevo León' && lat > 27)) return 'America/Matamoros'
  return MX_ZONES[region] ?? 'America/Mexico_City'
}

/** Nas Canárias é uma hora a menos que em Madri. */
const esZone = (region: string) => (region === 'Canarias' ? 'Atlantic/Canary' : 'Europe/Madrid')

const ZONES: Record<string, typeof usZone> = { US: usZone, CA: caZone, AU: auZone, MX: mxZone, ES: esZone }

/** Fuso do lugar. Nos demais países vale o do país. */
export const timezoneOf = (place: { region?: string; lat: number; lng: number }, country: { code: string; timezone?: string }) =>
  (place.region && ZONES[country.code]?.(place.region, place.lat, place.lng)) || country.timezone
