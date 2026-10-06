import { Lightbulb, Repeat } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface OccupancyRow { dow: number; hour: number; available_minutes: number; booked_minutes: number }
export interface MonthRow { month: string; new_customers: number; returning_customers: number }

const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' })
const heat = (pct: number) =>
  pct >= 0.8 ? 'bg-emerald-600 text-white' : pct >= 0.6 ? 'bg-emerald-500 text-white' : pct >= 0.4 ? 'bg-emerald-300 text-emerald-950'
    : pct >= 0.2 ? 'bg-emerald-100 text-emerald-900' : pct > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-zinc-50 text-zinc-400'

/** Weekday × hour heatmap of booked / available team time. */
export function OccupancyHeatmap({ rows }: { rows: OccupancyRow[] }) {
  const occRows = rows
  const occ = new Map(rows.map((r) => [`${r.dow}-${r.hour}`, r]))
  const firstHour = Math.min(...rows.map((r) => r.hour))
  const lastHour = Math.max(...rows.map((r) => r.hour))
  const occHours = rows.length ? Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i) : []
  const occDays = [1, 2, 3, 4, 5, 6, 0].filter((d) => rows.some((r) => r.dow === d))
  const totalAvail = rows.reduce((t, r) => t + r.available_minutes, 0)
  const totalBooked = rows.reduce((t, r) => t + r.booked_minutes, 0)
  const occAvg = totalAvail ? Math.round((totalBooked / totalAvail) * 100) : null
  // Only slots with ~2 h of team time in the period, so one-off hours don't skew the tip.
  const ranked = rows.filter((r) => r.available_minutes >= 120).map((r) => ({ ...r, pct: r.booked_minutes / r.available_minutes }))
  const busiest = ranked.length ? ranked.reduce((a, b) => (b.pct > a.pct ? b : a)) : null
  const emptiest = ranked.length ? ranked.reduce((a, b) => (b.pct < a.pct ? b : a)) : null

  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-semibold text-zinc-900">Ocupación por franja</p>
          <p className="text-xs text-zinc-500">Qué parte del horario de tu equipo estuvo reservada (últimos 30 días)</p>
        </div>
        {occAvg !== null && <p className="text-sm text-zinc-500">Media: <span className="text-lg font-bold text-zinc-900">{occAvg} %</span></p>}
      </div>
      {occRows.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500">Aún no hay datos suficientes.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-1 text-center text-[11px]">
              <thead>
                <tr>
                  <th className="w-10" />
                  {occHours.map((h) => <th key={h} className="font-medium text-zinc-500">{String(h).padStart(2, '0')}</th>)}
                </tr>
              </thead>
              <tbody>
                {occDays.map((d) => (
                  <tr key={d}>
                    <th className="pr-1 text-left font-medium text-zinc-600">{DAY_SHORT[d]}</th>
                    {occHours.map((h) => {
                      const c = occ.get(`${d}-${h}`)
                      if (!c) return <td key={h} className="rounded-md bg-zinc-50/50" />
                      const pct = c.booked_minutes / c.available_minutes
                      return (
                        <td key={h} title={`${DAY_NAMES[d]} ${h}:00 · ${Math.round(pct * 100)} %`} className={cn('h-8 rounded-md font-semibold tabular-nums', heat(pct))}>
                          {Math.round(pct * 100)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {busiest && emptiest && busiest !== emptiest && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-900">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                Lo más lleno: <b>{DAY_NAMES[busiest.dow].toLowerCase()} a las {busiest.hour}:00</b> ({Math.round(busiest.pct * 100)} %).
                Lo más vacío: <b>{DAY_NAMES[emptiest.dow].toLowerCase()} a las {emptiest.hour}:00</b> ({Math.round(emptiest.pct * 100)} %).
                Una promoción en esa franja (por ejemplo, un descuento en Instagram) puede ayudarte a llenarla.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** New vs returning customers per month + % who come back. */
export function ReturningCustomers({ months, repeat }: { months: MonthRow[]; repeat: { eligible: number; returned: number } | null }) {
  const maxMonth = Math.max(1, ...months.map((m) => m.new_customers + m.returning_customers))
  const repeatRate = repeat && repeat.eligible > 0 ? Math.round((repeat.returned / repeat.eligible) * 100) : null
  const thisMonth = months.at(-1)


  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-semibold text-zinc-900"><Repeat className="h-4 w-4" /> Clientes nuevos y que repiten</p>
          <p className="text-xs text-zinc-500">Clientes distintos que vinieron cada mes</p>
        </div>
        {repeatRate !== null && (
          <p className="text-sm text-zinc-500" title="De los clientes que vinieron por primera vez hace más de 2 meses, cuántos han vuelto">
            Vuelven: <span className="text-lg font-bold text-zinc-900">{repeatRate} %</span>
          </p>
        )}
      </div>
      {months.length === 0 || months.every((m) => m.new_customers + m.returning_customers === 0) ? (
        <p className="py-6 text-center text-sm text-zinc-500">Aún no hay datos suficientes.</p>
      ) : (
        <>
          <div className="flex h-40 items-end gap-3">
            {months.map((m) => {
              const total = m.new_customers + m.returning_customers
              return (
                <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] font-semibold text-zinc-700">{total || ''}</span>
                  <div className="flex w-full max-w-14 flex-col overflow-hidden rounded-t-md" style={{ height: `${(total / maxMonth) * 100}%` }}>
                    <div className="bg-zinc-900" style={{ flexGrow: m.returning_customers }} title={`${m.returning_customers} repiten`} />
                    <div className="bg-amber-400" style={{ flexGrow: m.new_customers }} title={`${m.new_customers} nuevos`} />
                  </div>
                  <span className="text-[11px] capitalize text-zinc-500">{monthLabel.format(new Date(m.month))}</span>
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-zinc-600">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-zinc-900" /> Repiten</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Nuevos</span>
            {thisMonth && thisMonth.new_customers + thisMonth.returning_customers > 0 && (
              <span className="ml-auto text-zinc-500">
                Este mes: {thisMonth.returning_customers} repiten y {thisMonth.new_customers} nuevos
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
