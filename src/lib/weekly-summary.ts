/** Weekly report numbers, computed from plain rows (no database here). */

export interface WeekAppointment {
  start_time: string
  status: string
  price: number
  service: string | null
  employee: string | null
}

export interface WeekSummary {
  appointments: number
  revenue: number
  noShows: number
  cancellations: number
  newCustomers: number
  reviews: number
  avgRating: number | null
  topService: { name: string; count: number } | null
  topEmployee: { name: string; count: number } | null
  /** 0 = Sunday … 6 = Saturday, in the business timezone. */
  busiestDay: { dow: number; count: number } | null
}

export interface WeekReport {
  current: WeekSummary
  previous: WeekSummary
  /** % change vs the previous week (null when there's nothing to compare). */
  change: { appointments: number | null; revenue: number | null; noShows: number | null }
  tip: string | null
}

const BILLABLE = new Set(['confirmed', 'completed'])

function top(values: (string | null)[]): { name: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: { name: string; count: number } | null = null
  for (const [name, count] of counts) if (!best || count > best.count) best = { name, count }
  return best
}

export function summarizeWeek(
  rows: WeekAppointment[],
  extra: { newCustomers: number; ratings: number[] },
  timeZone: string,
): WeekSummary {
  const happened = rows.filter((r) => r.status !== 'cancelled')
  const dowFmt = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' })
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const byDay = new Map<number, number>()
  for (const r of happened) {
    const d = DOW.indexOf(dowFmt.format(new Date(r.start_time)))
    byDay.set(d, (byDay.get(d) ?? 0) + 1)
  }
  let busiestDay: WeekSummary['busiestDay'] = null
  for (const [dow, count] of byDay) if (!busiestDay || count > busiestDay.count) busiestDay = { dow, count }

  return {
    appointments: happened.length,
    revenue: happened.filter((r) => BILLABLE.has(r.status)).reduce((s, r) => s + (r.price ?? 0), 0),
    noShows: rows.filter((r) => r.status === 'no_show').length,
    cancellations: rows.filter((r) => r.status === 'cancelled').length,
    newCustomers: extra.newCustomers,
    reviews: extra.ratings.length,
    avgRating: extra.ratings.length ? Math.round((extra.ratings.reduce((a, b) => a + b, 0) / extra.ratings.length) * 10) / 10 : null,
    topService: top(happened.map((r) => r.service)),
    topEmployee: top(happened.map((r) => r.employee)),
    busiestDay,
  }
}

export function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return null
  return Math.round(((curr - prev) / prev) * 100)
}

/** One practical suggestion, the most relevant first. */
function tipFor(c: WeekSummary, p: WeekSummary): string | null {
  const attended = c.appointments - c.noShows
  if (c.noShows >= 2 && c.noShows / Math.max(1, c.appointments) >= 0.1) {
    return `Te fallaron ${c.noShows} clientes. Activa los recordatorios y, para los servicios largos, pide una pequeña señal al reservar: es lo que más reduce las faltas.`
  }
  if (c.cancellations >= 3 && c.cancellations > p.cancellations) {
    return `Hubo ${c.cancellations} cancelaciones. Revisa tu plazo de cancelación en Configuración: con 24 h de margen te da tiempo a llenar el hueco.`
  }
  if (c.reviews === 0 && attended >= 5) {
    return 'No has recibido reseñas esta semana. Pide a tus clientes contentos que te valoren: las estrellas en tu página atraen clientes nuevos.'
  }
  if (p.appointments > 0 && c.appointments < p.appointments * 0.8) {
    return 'Semana más floja que la anterior. Comparte tu enlace de reservas en Instagram o manda un WhatsApp a tus clientes habituales.'
  }
  if (c.newCustomers >= 3) {
    return `¡${c.newCustomers} clientes nuevos! Dales un motivo para volver: el programa de puntos premia a los que repiten.`
  }
  return null
}

export function buildWeekReport(current: WeekSummary, previous: WeekSummary): WeekReport {
  return {
    current,
    previous,
    change: {
      appointments: pctChange(current.appointments, previous.appointments),
      revenue: pctChange(current.revenue, previous.revenue),
      noShows: pctChange(current.noShows, previous.noShows),
    },
    tip: tipFor(current, previous),
  }
}

/** Nothing happened in either week: don't send an empty report. */
export function isEmptyReport(r: WeekReport): boolean {
  return r.current.appointments === 0 && r.current.cancellations === 0 && r.previous.appointments === 0
}
