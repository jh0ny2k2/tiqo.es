import { createClient } from '@/lib/supabase/server'
import { getCurrentBusiness } from '@/lib/business'
import { formatISO, startOfDay, endOfDay, addDays, format, isToday, isTomorrow } from 'date-fns'
import { es } from 'date-fns/locale'
import { StatusBadge } from '@/components/ui/badge'
import { CustomerConfirmed } from '@/components/dashboard/customer-confirmed'
import { Avatar } from '@/components/ui/avatar'
import { formatPrice, formatTime, formatDuration, formatDate, inAppTz } from '@/lib/utils'
import { AppointmentActions } from '@/components/dashboard/appointment-actions'
import type { AppointmentStatus } from '@/types/database'
import Link from 'next/link'
import { CalendarCheck, CalendarPlus } from 'lucide-react'

interface AptRow {
  id: string; start_time: string; end_time: string; status: string; price: number; notes: string | null
  employees: { name: string; avatar_url: string | null } | null
  services: { name: string; duration_minutes: number } | null
  customers: { name: string; email: string | null; phone: string | null } | null
}

function dayLabel(startTime: string) {
  const d = new Date(startTime)
  if (isToday(d, { in: inAppTz }))    return 'Hoy'
  if (isTomorrow(d, { in: inAppTz })) return 'Mañana'
  return format(d, "EEEE d 'de' MMMM", { locale: es, in: inAppTz })
}

function groupByDay(apts: AptRow[]): { label: string; date: string; apts: AptRow[] }[] {
  const map = new Map<string, AptRow[]>()
  for (const apt of apts) {
    const key = formatDate(apt.start_time, 'yyyy-MM-dd')
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(apt)
  }
  return Array.from(map.entries()).map(([date, apts]) => ({
    label: dayLabel(apts[0].start_time),
    date,
    apts,
  }))
}

export default async function AppointmentsPage() {
  const supabase = await createClient()
  const { businessId, role } = await getCurrentBusiness()
  const isStaff = role === 'employee'
  const membership = { business_id: businessId }

  const from = formatISO(startOfDay(new Date(), { in: inAppTz }))
  const to   = formatISO(endOfDay(addDays(new Date(), 30, { in: inAppTz }), { in: inAppTz }))

  const [{ data: apts }, { data: confirmedRows }] = await Promise.all([
    supabase
      .from('appointments')
      .select(`id, start_time, end_time, status, price, notes,
        employees(name, avatar_url),
        services(name, duration_minutes),
        customers(name, email, phone)`)
      .eq('business_id', membership.business_id)
      .gte('start_time', from)
      .lte('start_time', to)
      .order('start_time'),
    // Appointments the customer confirmed from the reminder (✓).
    supabase
      .from('appointments')
      .select('id')
      .eq('business_id', membership.business_id)
      .gte('start_time', from)
      .lte('start_time', to)
      .not('customer_confirmed_at', 'is', null),
  ])
  const customerConfirmed = new Set(((confirmedRows ?? []) as { id: string }[]).map((r) => r.id))

  const appointments = (apts ?? []) as unknown as AptRow[]
  const groups = groupByDay(appointments)

  const total     = appointments.length
  const confirmed = appointments.filter((a) => a.status === 'confirmed').length
  const pending   = appointments.filter((a) => a.status === 'pending').length

  return (
    <div className="space-y-5 pb-24 lg:pb-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">{isStaff ? 'Mis citas' : 'Citas'}</h1>
          <p className="text-sm text-zinc-500 mt-0.5">Próximos 30 días</p>
        </div>
        <Link
          href="/dashboard/calendar"
          className="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
        >
          <CalendarPlus className="h-4 w-4" />
          <span className="hidden sm:inline">Nueva cita</span>
        </Link>
      </div>

      {/* Summary chips */}
      {total > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-100 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
            {total} en total
          </span>
          {confirmed > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
              {confirmed} confirmadas
            </span>
          )}
          {pending > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              {pending} pendientes
            </span>
          )}
        </div>
      )}

      {/* Grouped list */}
      {appointments.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-200 bg-white py-20 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100">
            <CalendarCheck className="h-6 w-6 text-zinc-500" />
          </div>
          <div>
            <p className="font-semibold text-zinc-700">Sin citas próximas</p>
            <p className="mt-0.5 text-sm text-zinc-500">Las citas de los próximos 30 días aparecerán aquí</p>
          </div>
          <Link
            href="/dashboard/calendar"
            className="mt-2 flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
          >
            <CalendarPlus className="h-4 w-4" />
            Añadir cita
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.date}>
              {/* Day label */}
              <div className="mb-2 flex items-center gap-3">
                <h2 className="text-sm font-semibold text-zinc-900 capitalize">{group.label}</h2>
                <div className="flex-1 h-px bg-zinc-100" />
                <span className="text-xs text-zinc-500">{group.apts.length} cita{group.apts.length !== 1 ? 's' : ''}</span>
              </div>

              <div className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
                <div className="divide-y divide-zinc-50">
                  {group.apts.map((apt, aptIdx) => {
                    const emp  = Array.isArray(apt.employees)  ? apt.employees[0]  : apt.employees
                    const svc  = Array.isArray(apt.services)   ? apt.services[0]   : apt.services
                    const cust = Array.isArray(apt.customers)  ? apt.customers[0]  : apt.customers

                    return (
                      <div key={apt.id} className={`flex items-center gap-4 px-4 py-3.5 hover:bg-zinc-50 transition-colors ${aptIdx === 0 ? 'rounded-t-2xl' : ''} ${aptIdx === group.apts.length - 1 ? 'rounded-b-2xl' : ''}`}>

                        {/* Time block */}
                        <div className="w-14 shrink-0 text-right">
                          <p className="text-sm font-bold tabular-nums text-zinc-900">{formatTime(apt.start_time)}</p>
                          <p className="text-[10px] tabular-nums text-zinc-500">{formatTime(apt.end_time)}</p>
                        </div>

                        <Avatar src={emp?.avatar_url ?? null} name={emp?.name ?? 'E'} size="sm" />

                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-zinc-900">{cust?.name ?? 'Cliente'}</p>
                          <p className="truncate text-xs text-zinc-500">
                            {svc?.name}
                            {svc?.duration_minutes && ` · ${formatDuration(svc.duration_minutes)}`}
                            {emp?.name && <> · {emp.name}</>}
                          </p>
                          {cust?.phone && (
                            <p className="text-[10px] text-zinc-500 mt-0.5">{cust.phone}</p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <StatusBadge status={apt.status as AppointmentStatus} />
                          {customerConfirmed.has(apt.id) && <CustomerConfirmed compact />}
                          <span className="text-sm font-bold text-zinc-900">{formatPrice(apt.price)}</span>
                        </div>

                        <AppointmentActions
                          appointmentId={apt.id}
                          currentStatus={apt.status as AppointmentStatus}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
