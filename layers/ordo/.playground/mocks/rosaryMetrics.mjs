// Prática › Rosários (GET /api/v1/admin/rosary/metrics), pinned to 2026-11-26.
// Example data: the titles are the catalogue's, the numbers are made up.
//
// Scenarios: normal | vazio (the API has the report, nobody prayed yet: the
// app that records prayers is not out) | sem-api (404, the view says "em
// breve").

const DAY = 86400000

const isoDate = date => date.toISOString().slice(0, 10)
const parse = value => new Date(`${value}T12:00:00Z`)

// The catalogue rosaries, a custom one its author published for everyone
// (named, "da comunidade"), and the private custom ones summed on one line.
const TOP = [
  ['catalog', 'traditional-anglican-rosary', 'Rosário Anglicano Tradicional', 0.21, 0.78, 11.2],
  ['catalog', '2-domingo-do-advento', '2º Domingo do Advento', 0.12, 0.71, 13.4],
  ['catalog', 'an-anglican-rosary-for-discipline', 'Um Rosário Anglicano pela Disciplina', 0.08, 0.69, 12.1],
  ['catalog', 'tomai-senhor-santo-inacio-de-loyola', 'Tomai, Senhor - Santo Inácio de Loyola', 0.06, 0.74, 10.3],
  ['catalog', 'oracao-da-serenidade', 'Oração da Serenidade', 0.05, 0.81, 9.6],
  ['custom', 'rosario-pela-minha-paroquia', 'Rosário pela minha paróquia', 0.04, 0.83, 14.2, true],
  ['catalog', 'rosario-para-os-cansados', 'Rosário para os cansados', 0.04, 0.66, 12.8],
  ['catalog', 'creio-em-ti-henriqueta-lisboa', 'Creio em Ti - Henriqueta Lisboa', 0.03, 0.72, 9.9],
  ['catalog', 'da-nos-a-paz-dom-pedro-casaldaliga', 'Dá-nos a Paz - Dom Pedro Casaldáliga', 0.03, 0.7, 10.7],
  ['custom', null, null, 0.11, 0.62, 15.3]
]

// The shape of a day of prayer: mornings and the evening, more on Sundays.
const HOURS = [1, 0, 0, 0, 1, 4, 9, 12, 8, 5, 3, 3, 4, 3, 2, 2, 3, 4, 6, 8, 9, 10, 7, 3]
const WEEKDAYS = [19, 13, 13, 14, 13, 13, 15]

const totalsFor = (sessions, previous = false) => {
  const completed = Math.round(sessions * (previous ? 0.68 : 0.72))
  const people = Math.round(sessions / (previous ? 3.1 : 3.4))
  const avg = previous ? 11.6 : 12.4
  return {
    sessions,
    completed,
    completion_rate: sessions ? Math.round(completed / sessions * 1000) / 1000 : 0,
    people,
    minutes: Math.round(sessions * avg),
    avg_minutes: avg,
    median_minutes: previous ? 10.5 : 11,
    per_person: people ? Math.round(sessions / people * 10) / 10 : 0
  }
}

const split = (total, weights) => {
  const sum = weights.reduce((a, b) => a + b, 0)
  return weights.map(weight => Math.round(total * weight / sum))
}

function metrics (start, end, limit) {
  const first = parse(start)
  const last = parse(end)
  const days = []
  for (let time = first.getTime(); time <= last.getTime(); time += DAY) {
    const date = new Date(time)
    // Recorded from 2026-10-15 on: the version of the app that sends them.
    if (isoDate(date) < '2026-10-15') continue
    const trend = 1 + (time - parse('2026-10-15').getTime()) / DAY / 90
    const sunday = date.getUTCDay() === 0 ? 1.45 : 1
    const wobble = 0.85 + ((date.getUTCDate() * 7) % 10) / 33
    days.push({ date: isoDate(date), sessions: Math.round(34 * trend * sunday * wobble) })
  }
  const sessions = days.reduce((sum, day) => sum + day.sessions, 0)
  const span = Math.round((last - first) / DAY) + 1
  const totals = totalsFor(sessions)
  const previous = totalsFor(Math.round(sessions * 0.82), true)

  const top = TOP.slice(0, limit).map(([kind, slug, title, share, done, avg, community]) => {
    const count = Math.round(sessions * share)
    return {
      rosary_kind: kind,
      rosary_slug: slug,
      title,
      ...(community ? { published_custom: true } : {}),
      sessions: count,
      completed: Math.round(count * done),
      people: Math.max(1, Math.round(count / (kind === 'custom' && !title ? 2.1 : 3.6))),
      minutes: Math.round(count * avg),
      avg_minutes: avg
    }
  })

  const [catalog, custom] = split(sessions, [0.85, 0.15])
  const [app, web, car] = split(sessions, [0.83, 0.12, 0.05])
  const progress = split(sessions, [0.08, 0.07, 0.06, 0.07, 0.72])
  const durations = split(sessions, [0.14, 0.31, 0.37, 0.12, 0.06])
  const [completedCount, closed, background, interrupted] = split(sessions, [0.72, 0.17, 0.08, 0.03])

  return {
    period: { start_date: start, end_date: end, days: span },
    totals,
    previous,
    by_day: days.map(day => ({ ...day, completed: Math.round(day.sessions * 0.72), people: Math.round(day.sessions / 1.6), minutes: Math.round(day.sessions * 12.4) })),
    top_rosaries: top,
    by_kind: [{ rosary_kind: 'catalog', sessions: catalog, people: Math.round(catalog / 3.4) }, { rosary_kind: 'custom', sessions: custom, people: Math.round(custom / 2.6) }],
    by_source: [{ source: 'app', sessions: app }, { source: 'web', sessions: web }, { source: 'car', sessions: car }],
    by_hour: split(sessions, HOURS).map((count, hour) => ({ hour, sessions: count })),
    by_weekday: split(sessions, WEEKDAYS).map((count, weekday) => ({ weekday, sessions: count })),
    progress: ['0-25', '25-50', '50-75', '75-99', '100'].map((bucket, index) => ({ bucket, sessions: progress[index] })),
    durations: ['<5', '5-10', '10-20', '20-30', '30+'].map((bucket, index) => ({ bucket, sessions: durations[index] })),
    end_reasons: [
      { end_reason: 'completed', sessions: completedCount },
      { end_reason: 'closed', sessions: closed },
      { end_reason: 'background', sessions: background },
      { end_reason: 'interrupted', sessions: interrupted }
    ]
  }
}

const empty = (start, end) => ({
  period: { start_date: start, end_date: end, days: Math.round((parse(end) - parse(start)) / DAY) + 1 },
  totals: totalsFor(0),
  previous: totalsFor(0, true),
  by_day: [],
  top_rosaries: [],
  by_kind: [],
  by_source: [],
  by_hour: [],
  by_weekday: [],
  progress: [],
  durations: [],
  end_reasons: []
})

export function handle ({ method, pathname, query, scenario }) {
  if (pathname !== '/api/v1/admin/rosary/metrics' || method !== 'GET') return null
  if (scenario === 'sem-api') return { status: 404, json: { error: 'Not found', code: 'NOT_FOUND' } }
  const start = query.get('start_date') || '2026-10-28'
  const end = query.get('end_date') || '2026-11-26'
  const limit = Number(query.get('limit')) || 10
  return { status: 200, json: scenario === 'vazio' ? empty(start, end) : metrics(start, end, limit) }
}
