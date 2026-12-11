// Oração da semana (Operação › Oração da semana), pinned to 2026-11-26.
//
//   GET    /api/v1/admin/rosary_weekly?from&weeks
//   PUT    /api/v1/admin/rosary_weekly/:week_start   { slug }
//   DELETE /api/v1/admin/rosary_weekly/:week_start
//
// Scenarios: normal (one week already chosen by hand) | sem-api (404, the
// view says "em breve"). Choices made in dev are kept until the scenario
// changes, like the flags.

const CURRENT = '2026-11-22'

const CHOICES = [
  { slug: 'julian-of-norwich', title: 'Rosário de Juliana de Norwich', category: 'Santos' },
  { slug: 'saint-patricks-breastplate', title: 'Peitoral de São Patrício', category: 'Santos' },
  { slug: 'celtic-prayer', title: 'Rosário de uma Oração Celta', category: 'Santos' },
  { slug: '2-domingo-apos-o-natal', title: '2º Domingo após o Natal', category: 'Estações' },
  { slug: 'batismo-de-nosso-senhor-jesus-cristo-1-domingo-da-epifania', title: 'Batismo de Nosso Senhor Jesus Cristo (1º Domingo da Epifania)', category: 'Estações' },
  { slug: 'prayer-of-saint-francis', title: 'Oração de São Francisco', category: 'Santos' },
  { slug: 'the-angelus', title: 'O Angelus', category: 'Clássicas' },
  { slug: 'compline', title: 'Completas', category: 'Noite' },
  { slug: 'rosario-chotki', title: 'Oração do Chotki (Rosário Bizantino) - Adaptada', category: 'Clássicas' },
  { slug: 'santo-andre-apostolo-30-de-novembro', title: 'Santo André, Apóstolo (30 de Novembro)', category: 'Santos' },
  { slug: '1-domingo-do-advento', title: '1º Domingo do Advento', category: 'Estações' },
  { slug: '2-domingo-do-advento', title: '2º Domingo do Advento', category: 'Estações' },
  { slug: '3-domingo-do-advento', title: '3º Domingo do Advento', category: 'Estações' },
  { slug: '4-domingo-do-advento', title: '4º Domingo do Advento', category: 'Estações' },
  { slug: 'natividade-de-nosso-senhor-jesus-cristo-25-de-dezembro', title: 'Natividade de Nosso Senhor Jesus Cristo (25 de dezembro)', category: 'Estações' },
  { slug: '1-domingo-apos-o-natal', title: '1º Domingo após o Natal', category: 'Estações' },
  { slug: 'ladainha-do-loc-1549', title: 'Ladainha do LOC 1549', category: 'Clássicas' },
  { slug: 'trisagion-jesus-prayer', title: 'Rosário do Triságio e da Oração de Jesus', category: 'Clássicas' }
]

const CALENDAR = {
  '2026-11-08': 'saint-patricks-breastplate',
  '2026-11-15': 'celtic-prayer',
  '2026-11-22': 'the-angelus',
  '2026-11-29': '1-domingo-do-advento',
  '2026-12-06': '2-domingo-do-advento',
  '2026-12-13': '3-domingo-do-advento',
  '2026-12-20': '4-domingo-do-advento',
  '2026-12-27': '1-domingo-apos-o-natal',
  '2027-01-03': '2-domingo-apos-o-natal',
  '2027-01-10': 'batismo-de-nosso-senhor-jesus-cristo-1-domingo-da-epifania'
}

const USAGE = {
  '2026-11-08': { sessions: 6, people_days: 5 },
  '2026-11-15': { sessions: 9, people_days: 7 },
  '2026-11-22': { sessions: 4, people_days: 3 }
}

const INITIAL_OVERRIDES = { '2026-12-13': 'julian-of-norwich' }
let overrides = { ...INITIAL_OVERRIDES }
let lastScenario = 'normal'

const addDays = (iso, days) => {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const sunday = iso => {
  const date = new Date(`${iso}T12:00:00Z`)
  return addDays(iso, -date.getUTCDay())
}

const titleOf = slug => CHOICES.find(choice => choice.slug === slug)?.title || null

const week = weekStart => {
  const calendar = CALENDAR[weekStart] || 'prayer-of-saint-francis'
  const override = overrides[weekStart] || null
  const slug = override || calendar
  return {
    week_start: weekStart,
    week_end: addDays(weekStart, 6),
    calendar_slug: calendar,
    override_slug: override,
    slug,
    source: override ? 'override' : 'calendar',
    title: titleOf(slug),
    usage: weekStart <= CURRENT ? (override ? null : USAGE[weekStart] || { sessions: 0, people_days: 0 }) : null
  }
}

const error = (status, code, message) => ({ status, json: { error: message, code } })

export function handle ({ method = 'GET', pathname, query, body, scenario = 'normal' }) {
  if (!pathname.startsWith('/api/v1/admin/rosary_weekly')) return null
  if (scenario !== lastScenario) {
    overrides = { ...INITIAL_OVERRIDES }
    lastScenario = scenario
  }
  if (scenario === 'sem-api') return error(404, 'NOT_FOUND', 'Not found')

  if (pathname === '/api/v1/admin/rosary_weekly' && method === 'GET') {
    const params = query instanceof URLSearchParams ? query : new URLSearchParams(query || '')
    const from = sunday(params.get('from') || addDays(CURRENT, -14))
    const count = Math.min(Math.max(Number(params.get('weeks')) || 10, 1), 26)
    const weeks = Array.from({ length: count }, (_, index) => week(addDays(from, index * 7)))
    return { status: 200, json: { current_week_start: CURRENT, weeks, choices: CHOICES } }
  }

  const one = pathname.match(/^\/api\/v1\/admin\/rosary_weekly\/(\d{4}-\d{2}-\d{2})$/)
  if (!one) return null
  const weekStart = one[1]
  if (sunday(weekStart) !== weekStart) return error(422, 'WEEK_START_NOT_SUNDAY', 'A semana começa no domingo.')
  if (weekStart < CURRENT) return error(422, 'WEEK_IN_PAST', 'Essa semana já passou.')

  if (method === 'PUT') {
    const slug = body?.slug
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(slug)) return error(422, 'INVALID_SLUG', 'Endereço de rosário inválido.')
    overrides[weekStart] = slug
    return { status: 200, json: week(weekStart) }
  }
  if (method === 'DELETE') {
    delete overrides[weekStart]
    return { status: 204, json: null }
  }
  return null
}
