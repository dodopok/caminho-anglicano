/** Fuso do aparelho → país do diretório. O que não está aqui começa no país padrão do idioma. */
export const TIMEZONE_COUNTRIES: Record<string, string> = {
  'Europe/London': 'ENG',
  'Europe/Dublin': 'IE',
  'Europe/Belfast': 'IE',
  'Europe/Lisbon': 'PT',
  'Atlantic/Madeira': 'PT',
  'Atlantic/Azores': 'PT',
  'Africa/Luanda': 'AO',
  'Africa/Maputo': 'MZ',
  'Africa/Johannesburg': 'ZA',
  'Pacific/Auckland': 'NZ',
  'Africa/Lagos': 'NG',
  'Africa/Nairobi': 'KE',
  'Africa/Kampala': 'UG',
  'Asia/Singapore': 'SG',
  'Asia/Hong_Kong': 'HK',
  'Asia/Tokyo': 'JP',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'America/Detroit': 'US',
  'America/Boise': 'US',
  'America/Indiana/Indianapolis': 'US',
  'America/Kentucky/Louisville': 'US',
  'Pacific/Honolulu': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/St_Johns': 'CA',
  'America/Regina': 'CA',
  'America/Montreal': 'CA',
  'America/Moncton': 'CA',
  'America/Glace_Bay': 'CA',
  'America/Goose_Bay': 'CA',
  'America/Thunder_Bay': 'CA',
  'America/Whitehorse': 'CA',
  'America/Yellowknife': 'CA',
  'America/Iqaluit': 'CA',
  'America/Sao_Paulo': 'BR',
  'America/Recife': 'BR',
  'America/Fortaleza': 'BR',
  'America/Bahia': 'BR',
  'America/Belem': 'BR',
  'America/Manaus': 'BR',
  'America/Cuiaba': 'BR',
  'America/Campo_Grande': 'BR',
  'America/Maceio': 'BR',
  'America/Porto_Velho': 'BR',
  'America/Boa_Vista': 'BR',
  'America/Rio_Branco': 'BR',
  'America/Araguaina': 'BR',
  'America/Santarem': 'BR',
  'America/Noronha': 'BR',
}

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

const ZONES: Record<string, typeof usZone> = { US: usZone, CA: caZone }

/** Fuso do lugar. Nos demais países vale o do país. */
export const timezoneOf = (place: { region?: string; lat: number; lng: number }, country: { code: string; timezone?: string }) =>
  (place.region && ZONES[country.code]?.(place.region, place.lat, place.lng)) || country.timezone
