import { TrendingUp, TrendingDown, Euro, CalendarCheck, UserX, UserPlus, Receipt } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { formatPrice } from '@/lib/utils'
import { UpgradeCard } from '@/components/dashboard/upgrade-card'
import { cn } from '@/lib/utils'

interface AptRow {
  start_time: string
  status: string
  price: number
  services: { name: string } | { name: string }[] | null
  employees: { name: string } | { name: string }[] | null
}

const DAY_MS = 86_400_000
const PERIOD_DAYS = 30
const BILLABLE = new Set(['completed', 'confirmed'])

// Server component: rendered once per request, so reading the clock is safe.
function requestTime(): number {
  return Date.now()
}

function one<T>(v: T | T[] | null): T | null {
  return Array.isArray(v) ? v[0] ?? null : v
}

function pctChange(curr: number, prev: number): number | null {
  if (prev === 0) return curr === 0 ? 0 : null
  return Math.round(((curr - prev) / prev) * 100)
}

interface Summary {
  revenue: number
  appointments: number
  noShowRate: number
  avgTicket: number
}

function summarize(rows: AptRow[], now: number): Summary {
  const valid = rows.filter((r) => r.status !== 'cancelled')
  const billable = valid.filter((r) => BILLABLE.has(r.status) && new Date(r.start_time).getTime() <= now)
  const revenue = billable.reduce((s, r) => s + r.price, 0)
  const noShows = valid.filter((r) => r.status === 'no_show').length
  const attended = valid.filter((r) => r.status === 'completed').length
  return {
    revenue,
    appointments: valid.length,
    noShowRate: noShows + attended > 0 ? Math.round((noShows / (noShows + attended)) * 100) : 0,
    avgTicket: billable.length > 0 ? Math.round(revenue / billable.length) : 0,
  }
}

function rank(rows: AptRow[], key: (r: AptRow) => string | null) {
  const map = new Map<string, { count: number; revenue: number }>()
  for (const r of rows) {
    const k = key(r)
    if (!k || r.status === 'cancelled') continue
    const cur = map.get(k) ?? { count: 0, revenue: 0 }
    cur.count += 1
    if (BILLABLE.has(r.status)) cur.revenue += r.price
    map.set(k, cur)
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
    .slice(0, 5)
}

export default async function StatsPage() {
  const { businessId, plan } = await requireOwner()

  if (!hasFeature(plan.plan, 'advanced_stats')) {
    return (
      <div className="space-y-5 pb-24 lg:pb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Estadísticas</h1>
          <p className="mt-0.5 text-sm text-zinc-500">Cómo va tu negocio, de un vistazo</p>
        </div>
        <UpgradeCard
          feature="advanced_stats"
          title="Entiende cómo va tu negocio"
          description="Ingresos de los últimos 30 días comparados con el mes anterior, servicios y profesionales que más facturan, horas punta y tasa de clientes que no se presentan."
        />
        <div aria-hidden className="pointer-events-none grid select-none gap-4 opacity-40 blur-[2px] sm:grid-cols-2 lg:grid-cols-4">
          {['Ingresos', 'Citas', 'No presentados', 'Ticket medio'].map((l) => (
            <div key={l} className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <p className="text-xs text-zinc-500">{l}</p>
              <p className="mt-2 text-2xl font-bold text-zinc-900">— —</p>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const supabase = await createClient()
  const now = requestTime()
  const periodStart = now - PERIOD_DAYS * DAY_MS
  const prevStart = now - 2 * PERIOD_DAYS * DAY_MS

  const [{ data: aptsRaw }, { data: bizRaw }, { count: newCustomers }, { count: prevCustomers }] = await Promise.all([
    supabase
      .from('appointments')
      .select('start_time, status, price, services(name), employees(name)')
      .eq('business_id', businessId)
      .gte('start_time', new Date(prevStart).toISOString())
      .lte('start_time', new Date(now).toISOString()),
    supabase.from('businesses').select('timezone').eq('id', businessId).single(),
    supabase.from('customers').select('id', { count: 'exact', head: true })
      .eq('business_id', businessId).gte('created_at', new Date(periodStart).toISOString()),
    supabase.from('customers').select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .gte('created_at', new Date(prevStart).toISOString())
      .lt('created_at', new Date(periodStart).toISOString()),
  ])

  const timeZone = (bizRaw as { timezone: string } | null)?.timezone ?? 'Europe/Madrid'
  const rows = (aptsRaw ?? []) as unknown as AptRow[]
  const current = rows.filter((r) => new Date(r.start_time).getTime() >= periodStart)
  const previous = rows.filter((r) => new Date(r.start_time).getTime() < periodStart)

  const cur = summarize(current, now)
  const prev = summarize(previous, now)

  // Revenue per day (business timezone)
  const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const dayLabel = new Intl.DateTimeFormat('es-ES', { timeZone, day: 'numeric', month: 'short' })
  const days: { key: string; label: string; revenue: number }[] = []
  for (let i = PERIOD_DAYS - 1; i >= 0; i--) {
    const d = new Date(now - i * DAY_MS)
    days.push({ key: dayKey.format(d), label: dayLabel.format(d), revenue: 0 })
  }
  const dayIndex = new Map(days.map((d, i) => [d.key, i]))
  for (const r of current) {
    if (!BILLABLE.has(r.status)) continue
    const idx = dayIndex.get(dayKey.format(new Date(r.start_time)))
    if (idx !== undefined) days[idx].revenue += r.price
  }
  const maxDay = Math.max(1, ...days.map((d) => d.revenue))

  // Busiest hours
  const hourFmt = new Intl.DateTimeFormat('es-ES', { timeZone, hour: 'numeric', hourCycle: 'h23' })
  const hours = new Map<number, number>()
  for (const r of current) {
    if (r.status === 'cancelled') continue
    const h = Number(hourFmt.format(new Date(r.start_time)))
    hours.set(h, (hours.get(h) ?? 0) + 1)
  }
  const hourRange = Array.from({ length: 14 }, (_, i) => i + 8)
  const maxHour = Math.max(1, ...hourRange.map((h) => hours.get(h) ?? 0))

  const topServices = rank(current, (r) => one(r.services)?.name ?? null)
  const topEmployees = rank(current, (r) => one(r.employees)?.name ?? null)

  const kpis = [
    { label: 'Ingresos', value: formatPrice(cur.revenue), change: pctChange(cur.revenue, prev.revenue), icon: Euro, good: 'up' as const },
    { label: 'Citas', value: String(cur.appointments), change: pctChange(cur.appointments, prev.appointments), icon: CalendarCheck, good: 'up' as const },
    { label: 'No presentados', value: `${cur.noShowRate}%`, change: cur.noShowRate - prev.noShowRate, icon: UserX, good: 'down' as const, points: true },
    { label: 'Clientes nuevos', value: String(newCustomers ?? 0), change: pctChange(newCustomers ?? 0, prevCustomers ?? 0), icon: UserPlus, good: 'up' as const },
    { label: 'Ticket medio', value: formatPrice(cur.avgTicket), change: pctChange(cur.avgTicket, prev.avgTicket), icon: Receipt, good: 'up' as const },
  ]

  return (
    <div className="space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Estadísticas</h1>
        <p className="mt-0.5 text-sm text-zinc-500">Últimos 30 días comparados con los 30 anteriores</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k) => {
          const positive = k.change !== null && (k.good === 'up' ? k.change > 0 : k.change < 0)
          const negative = k.change !== null && (k.good === 'up' ? k.change < 0 : k.change > 0)
          return (
            <div key={k.label} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-500">{k.label}</p>
                <k.icon className="h-4 w-4 text-zinc-300" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-zinc-900">{k.value}</p>
              <p className={cn(
                'mt-1 flex items-center gap-1 text-xs font-medium',
                positive ? 'text-emerald-600' : negative ? 'text-red-500' : 'text-zinc-500'
              )}>
                {k.change === null ? 'Sin datos previos' : (
                  <>
                    {k.change > 0 ? <TrendingUp className="h-3 w-3" /> : k.change < 0 ? <TrendingDown className="h-3 w-3" /> : null}
                    {k.change > 0 ? '+' : ''}{k.change}{k.points ? ' pts' : '%'}
                  </>
                )}
              </p>
            </div>
          )
        })}
      </div>

      {/* Revenue chart */}
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-baseline justify-between">
          <p className="font-semibold text-zinc-900">Ingresos por día</p>
          <p className="text-xs text-zinc-500">Citas confirmadas y completadas</p>
        </div>
        <div className="overflow-x-auto">
          <div className="flex h-44 items-end gap-0.5 sm:gap-1">
            {days.map((d, i) => (
              <div key={d.key} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className="w-full rounded-t-md bg-zinc-900/85 transition-colors group-hover:bg-zinc-900"
                  style={{ height: `${Math.max(d.revenue > 0 ? 4 : 1, (d.revenue / maxDay) * 100)}%`, opacity: d.revenue > 0 ? 1 : 0.15 }}
                />
                <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white group-hover:block">
                  {d.label}: {formatPrice(d.revenue)}
                </span>
                {i % 5 === 0 && (
                  <span className="absolute -bottom-5 left-0 whitespace-nowrap text-[10px] text-zinc-500">{d.label}</span>
                )}
              </div>
            ))}
          </div>
          <div className="h-5" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <RankCard title="Servicios que más facturan" rows={topServices} />
        <RankCard title="Profesionales" rows={topEmployees} />

        {/* Busiest hours */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <p className="mb-4 font-semibold text-zinc-900">Horas punta</p>
          <div className="space-y-1.5">
            {hourRange.map((h) => {
              const c = hours.get(h) ?? 0
              return (
                <div key={h} className="flex items-center gap-2 text-xs">
                  <span className="w-10 tabular-nums text-zinc-500">{String(h).padStart(2, '0')}:00</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${(c / maxHour) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right tabular-nums text-zinc-500">{c}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function RankCard({ title, rows }: { title: string; rows: { name: string; count: number; revenue: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.revenue))
  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <p className="mb-4 font-semibold text-zinc-900">{title}</p>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500">Aún no hay datos en este periodo</p>
      ) : (
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={r.name}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-[10px] font-bold text-zinc-500">{i + 1}</span>
                  <span className="truncate font-medium text-zinc-800">{r.name}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-zinc-900">{formatPrice(r.revenue)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                  <div className="h-full rounded-full bg-zinc-900" style={{ width: `${(r.revenue / max) * 100}%` }} />
                </div>
                <span className="w-14 text-right text-[11px] text-zinc-500">{r.count} cita{r.count !== 1 ? 's' : ''}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
