import { describe, expect, it } from 'vitest'
import { buildWeekReport, isEmptyReport, summarizeWeek, type WeekAppointment } from '@/lib/weekly-summary'

const TZ = 'Europe/Madrid'
const apt = (start: string, status = 'completed', price = 1500, service = 'Corte', employee = 'Juan'): WeekAppointment =>
  ({ start_time: start, status, price, service, employee })

// Week of Mon 5 – Sun 11 Oct 2026 (CEST, UTC+2).
const week = [
  apt('2026-10-05T08:00:00Z'),
  apt('2026-10-09T08:00:00Z', 'completed', 2000, 'Corte + barba', 'Rubén'),
  apt('2026-10-09T09:00:00Z'),
  apt('2026-10-09T10:00:00Z', 'no_show'),
  apt('2026-10-10T08:00:00Z', 'cancelled'),
]

describe('informe semanal', () => {
  it('cuenta citas, ingresos, faltas y cancelaciones', () => {
    const s = summarizeWeek(week, { newCustomers: 2, ratings: [5, 4] }, TZ)
    expect(s).toMatchObject({ appointments: 4, revenue: 5000, noShows: 1, cancellations: 1, newCustomers: 2, reviews: 2, avgRating: 4.5 })
  })

  it('servicio estrella, barbero con más citas y día más fuerte', () => {
    const s = summarizeWeek(week, { newCustomers: 0, ratings: [] }, TZ)
    expect(s.topService).toEqual({ name: 'Corte', count: 3 })
    expect(s.topEmployee).toEqual({ name: 'Juan', count: 3 })
    expect(s.busiestDay).toEqual({ dow: 5, count: 3 }) // viernes
  })

  it('el día se calcula en hora de Madrid (no en UTC)', () => {
    // Lunes 23:30 en Madrid = lunes 21:30 UTC; martes 00:30 Madrid = lunes 22:30 UTC.
    const s = summarizeWeek([apt('2026-10-05T21:30:00Z'), apt('2026-10-05T22:30:00Z'), apt('2026-10-05T22:45:00Z')], { newCustomers: 0, ratings: [] }, TZ)
    expect(s.busiestDay).toEqual({ dow: 2, count: 2 }) // martes
  })

  it('compara con la semana anterior', () => {
    const prev = summarizeWeek([apt('2026-09-28T08:00:00Z'), apt('2026-09-29T08:00:00Z')], { newCustomers: 0, ratings: [] }, TZ)
    const cur = summarizeWeek(week, { newCustomers: 0, ratings: [] }, TZ)
    const r = buildWeekReport(cur, prev)
    expect(r.change.appointments).toBe(100)
    expect(r.change.revenue).toBe(67)
  })

  it('si no hay semana anterior no inventa porcentajes', () => {
    const r = buildWeekReport(summarizeWeek(week, { newCustomers: 0, ratings: [] }, TZ), summarizeWeek([], { newCustomers: 0, ratings: [] }, TZ))
    expect(r.change.appointments).toBeNull()
  })

  it('consejo: muchas faltas → recordatorios y señal', () => {
    const many = [...week, apt('2026-10-06T08:00:00Z', 'no_show'), apt('2026-10-07T08:00:00Z', 'no_show')]
    const r = buildWeekReport(summarizeWeek(many, { newCustomers: 0, ratings: [] }, TZ), summarizeWeek([], { newCustomers: 0, ratings: [] }, TZ))
    expect(r.tip).toContain('señal')
  })

  it('no se envía si las dos semanas están vacías', () => {
    const empty = summarizeWeek([], { newCustomers: 0, ratings: [] }, TZ)
    expect(isEmptyReport(buildWeekReport(empty, empty))).toBe(true)
    expect(isEmptyReport(buildWeekReport(summarizeWeek(week, { newCustomers: 0, ratings: [] }, TZ), empty))).toBe(false)
  })
})
