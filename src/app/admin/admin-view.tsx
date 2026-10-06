// Admin panel UI (data and the access check live in page.tsx).
import Link from 'next/link'
import { ExternalLink, Mail, Search, AlertTriangle } from 'lucide-react'
import type { AdminBusiness, AdminOverview } from '@/lib/admin'
import { Logo } from '@/components/brand/logo'
import { cn, formatDate, formatPrice } from '@/lib/utils'
import type { EffectivePlan } from '@/lib/plans'
import { CANCEL_REASONS } from '@/lib/retention'

const PLAN_BADGE: Record<EffectivePlan, { label: string; cls: string }> = {
  business: { label: 'Business', cls: 'bg-violet-100 text-violet-800' },
  pro: { label: 'Pro', cls: 'bg-emerald-100 text-emerald-800' },
  free: { label: 'Prueba', cls: 'bg-amber-100 text-amber-800' },
  expired: { label: 'Caducado', cls: 'bg-zinc-100 text-zinc-600' },
}

const FILTERS: { id: string; label: string; match: (b: AdminBusiness) => boolean }[] = [
  { id: 'todos', label: 'Todos', match: () => true },
  { id: 'pagando', label: 'Pagando', match: (b) => b.plan === 'pro' || b.plan === 'business' },
  { id: 'prueba', label: 'En prueba', match: (b) => b.plan === 'free' },
  { id: 'caducados', label: 'Caducados', match: (b) => b.plan === 'expired' },
  { id: 'sin-configurar', label: 'Sin configurar', match: (b) => b.stats.services_active === 0 || b.stats.employees_active === 0 },
]

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const relative = (iso: string | null) => {
  if (!iso) return '—'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return days <= 0 ? 'hoy' : days === 1 ? 'ayer' : `hace ${days} d`
}

function PlanBadge({ b }: { b: AdminBusiness }) {
  const p = PLAN_BADGE[b.plan]
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', p.cls)}>{p.label}</span>
      {b.plan === 'free' && b.trialDaysLeft != null && <span className="text-[11px] text-zinc-500">{b.trialDaysLeft} d</span>}
      {b.pastDue && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Pago pendiente</span>}
    </span>
  )
}

interface ViewProps {
  o: AdminOverview
  email: string | undefined
  q: string
  filtro: string
}

export function AdminView({ o, email, q, filtro }: ViewProps) {
  const filter = FILTERS.find((f) => f.id === filtro) ?? FILTERS[0]
  const needle = q.trim().toLowerCase()
  const list = o.businesses.filter((b) => filter.match(b) && (!needle || [b.name, b.slug, b.city, b.ownerEmail].some((v) => v?.toLowerCase().includes(needle))))
  const endingSoon = o.businesses
    .filter((b) => b.plan === 'free' && b.trialDaysLeft != null && b.trialDaysLeft <= 7)
    .sort((a, b) => (a.trialDaysLeft ?? 0) - (b.trialDaysLeft ?? 0))
  const maxWeek = Math.max(1, ...o.signupsByWeek.map((w) => w.count))
  const paying = o.paying.pro + o.paying.business

  const kpis = [
    { label: 'Ingresos al mes (MRR)', value: formatPrice(o.mrr), sub: `${formatPrice(Math.round(o.mrr / 1.21))} sin IVA` },
    { label: 'Pagando', value: String(paying), sub: `${o.paying.pro} Pro · ${o.paying.business} Business` },
    { label: 'En prueba', value: String(o.trialing), sub: `${endingSoon.length} ${endingSoon.length === 1 ? 'termina' : 'terminan'} esta semana` },
    { label: 'Conversión', value: o.conversion == null ? '—' : `${Math.round(o.conversion * 100)} %`, sub: `${n(o.expired, 'caducado', 'caducados')} sin pagar` },
    { label: 'Altas (30 días)', value: String(o.signups30d), sub: `${n(o.owners, 'dueño', 'dueños')} en total` },
    { label: 'Reservas (30 días)', value: o.bookings30d.toLocaleString('es-ES'), sub: `en ${n(o.businesses.length, 'negocio', 'negocios')}` },
  ]

  return (
    <div className="min-h-dvh bg-zinc-50">
      <header className="border-b border-zinc-100 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="rounded-md bg-zinc-900 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Admin</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-zinc-500 sm:inline">{email}</span>
            <Link href="/dashboard" className="font-medium text-zinc-700 hover:text-zinc-900">Mi panel</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-zinc-500">{k.label}</p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">{k.value}</p>
              <p className="mt-0.5 text-[11px] text-zinc-500">{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Trials ending */}
          <section className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-zinc-50 px-5 py-4">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="font-semibold text-zinc-900">Pruebas que terminan en 7 días</h2>
            </div>
            {endingSoon.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-zinc-500">Ninguna prueba termina esta semana.</p>
            ) : (
              <ul className="divide-y divide-zinc-50">
                {endingSoon.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-900">{b.name}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {n(b.trialDaysLeft ?? 0, 'día', 'días')} · {n(b.stats.bookings_total, 'reserva', 'reservas')} · {n(b.stats.services_active, 'servicio', 'servicios')} · {n(b.stats.employees_active, 'profesional', 'profesionales')}
                      </p>
                    </div>
                    {b.ownerEmail && (
                      <a
                        href={`mailto:${b.ownerEmail}?subject=${encodeURIComponent(`Tu prueba de Tiqo para ${b.name}`)}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-200"
                      >
                        <Mail className="h-3.5 w-3.5" /> Escribir
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Signups */}
          <section className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-zinc-900">Altas por semana</h2>
            <div className="mt-5 flex h-36 items-end gap-2">
              {o.signupsByWeek.map((w) => (
                <div key={w.week} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-zinc-700">{w.count || ''}</span>
                  <div className="w-full rounded-t-md bg-zinc-900" style={{ height: `${Math.max(4, (w.count / maxWeek) * 100)}px`, opacity: w.count ? 1 : 0.12 }} />
                  <span className="text-[10px] text-zinc-500">{formatDate(w.week, 'd MMM')}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Churn */}
        <section className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
          <div className="border-b border-zinc-50 px-5 py-4">
            <h2 className="font-semibold text-zinc-900">Bajas (últimos 90 días)</h2>
            <p className="text-xs text-zinc-500">Lo que contestan en “¿Por qué te vas?” y cuántos se quedan con la oferta.</p>
          </div>
          {o.churn.reasons.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-zinc-500">Nadie ha intentado darse de baja. 🎉</p>
          ) : (
            <div className="grid gap-6 p-5 lg:grid-cols-2">
              <ul className="space-y-2.5">
                {o.churn.reasons.map((r) => {
                  const total = r.cancelled + r.retained
                  return (
                    <li key={r.reason}>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-700">{CANCEL_REASONS.find((x) => x.id === r.reason)?.label ?? r.reason}</span>
                        <span className="text-zinc-500">{r.cancelled} se van · <span className="font-semibold text-emerald-700">{r.retained} se quedan</span></span>
                      </div>
                      <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="bg-emerald-500" style={{ width: `${(r.retained / total) * 100}%` }} />
                        <div className="bg-red-400" style={{ width: `${(r.cancelled / total) * 100}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
              <ul className="divide-y divide-zinc-50 rounded-xl border border-zinc-100">
                {o.churn.recent.map((f, i) => (
                  <li key={i} className="px-4 py-2.5 text-sm">
                    <p className="flex justify-between gap-2">
                      <span className="truncate font-medium text-zinc-900">{f.business}</span>
                      <span className={cn('shrink-0 text-xs font-semibold', f.outcome === 'cancelled' ? 'text-red-600' : 'text-emerald-700')}>
                        {f.outcome === 'cancelled' ? 'Se fue' : 'Se quedó'}
                      </span>
                    </p>
                    <p className="text-xs text-zinc-500">{CANCEL_REASONS.find((x) => x.id === f.reason)?.label ?? f.reason} · {relative(f.created_at)}</p>
                    {f.comment && <p className="mt-1 text-xs italic text-zinc-600">“{f.comment}”</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* All businesses */}
        <section className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-50 px-5 py-4">
            <h2 className="font-semibold text-zinc-900">Negocios <span className="font-normal text-zinc-500">({list.length})</span></h2>
            <form className="flex items-center gap-2" action="/admin">
              <input type="hidden" name="filtro" value={filter.id} />
              <label className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  name="q"
                  defaultValue={q}
                  placeholder="Nombre, ciudad o email"
                  className="w-56 rounded-xl border border-zinc-200 py-2 pl-8 pr-3 text-sm focus:border-zinc-400 focus:outline-none"
                />
              </label>
            </form>
          </div>
          <div className="flex flex-wrap gap-1.5 border-b border-zinc-50 px-5 py-3">
            {FILTERS.map((f) => (
              <Link
                key={f.id}
                href={`/admin?filtro=${f.id}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                className={cn('rounded-lg px-2.5 py-1 text-xs font-medium', f.id === filter.id ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200')}
              >
                {f.label} <span className="opacity-60">{o.businesses.filter(f.match).length}</span>
              </Link>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-2.5 font-semibold">Negocio</th>
                  <th className="px-3 py-2.5 font-semibold">Dueño</th>
                  <th className="px-3 py-2.5 font-semibold">Plan</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Reservas 30 d / total</th>
                  <th className="px-3 py-2.5 font-semibold">Última reserva</th>
                  <th className="px-3 py-2.5 font-semibold">Configuración</th>
                  <th className="px-5 py-2.5 font-semibold">Alta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {list.map((b) => (
                  <tr key={b.id} className="hover:bg-zinc-50/60">
                    <td className="px-5 py-3">
                      <a href={`/negocio/${b.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:underline">
                        {b.name} <ExternalLink className="h-3 w-3 text-zinc-400" />
                      </a>
                      <p className="text-xs text-zinc-500">{b.city ?? 'Sin ciudad'}{!b.is_active && ' · desactivado'}</p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {b.ownerEmail ? <a href={`mailto:${b.ownerEmail}`} className="text-zinc-700 hover:underline">{b.ownerEmail}</a> : '—'}
                    </td>
                    <td className="px-3 py-3"><PlanBadge b={b} /></td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-700">
                      <span className="font-semibold text-zinc-900">{b.stats.bookings_30d}</span> / {b.stats.bookings_total}
                    </td>
                    <td className="px-3 py-3 text-xs text-zinc-600">{relative(b.stats.last_booking_at)}</td>
                    <td className="px-3 py-3 text-xs">
                      <span className={b.stats.services_active ? 'text-zinc-600' : 'font-semibold text-red-600'}>{b.stats.services_active} serv.</span>
                      {' · '}
                      <span className={b.stats.employees_active ? 'text-zinc-600' : 'font-semibold text-red-600'}>{b.stats.employees_active} prof.</span>
                      {' · '}
                      <span className="text-zinc-600">{n(b.stats.customers_total, 'cliente', 'clientes')}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-zinc-600">{formatDate(b.created_at, 'd MMM yyyy')}</td>
                  </tr>
                ))}
                {list.length === 0 && (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-sm text-zinc-500">No hay negocios con ese filtro.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}
