import { createClient, getSessionUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { formatPrice, formatDate, formatTime, formatDuration } from '@/lib/utils'
import { Clock, CalendarDays, CalendarClock, ArrowRight, Scissors, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import { CustomerNav } from '@/components/customer/customer-nav'
import { CancelAppointment } from '@/components/customer/cancel-appointment'
import { RateAppointment } from '@/components/customer/rate-appointment'
import { LoyaltyCards, type LoyaltyCard } from '@/components/customer/loyalty-cards'
import type { AppointmentStatus } from '@/types/database'

interface Apt {
  id: string; start_time: string; end_time: string; status: string; price: number
  deposit_status: string
  reschedule_count: number
  employees: unknown; services: unknown; businesses: unknown; reviews: unknown
}

const HOUR_MS = 3_600_000

function canReschedule(apt: Apt, now: number) {
  const policyHours = getField<number>(apt.businesses, 'cancellation_policy_hours') ?? 24
  return apt.deposit_status !== 'pending'
    && (apt.reschedule_count ?? 0) < 2
    && new Date(apt.start_time).getTime() - policyHours * HOUR_MS > now
}

function RescheduleLink({ apt, dark = false }: { apt: Apt; dark?: boolean }) {
  return (
    <Link
      href={`/mi-cuenta/citas/${apt.id}/cambiar`}
      className={dark
        ? 'inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-100'
        : 'inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-200'}
    >
      <CalendarClock className="h-3.5 w-3.5" /> Cambiar hora
    </Link>
  )
}

function cancelProps(apt: Apt, now: number) {
  const policyHours = getField<number>(apt.businesses, 'cancellation_policy_hours') ?? 24
  return {
    appointmentId: apt.id,
    policyHours,
    phone: getField<string>(apt.businesses, 'phone'),
    hasPaidDeposit: apt.deposit_status === 'paid',
    canCancel: apt.deposit_status === 'pending' || new Date(apt.start_time).getTime() - policyHours * HOUR_MS > now,
  }
}

export default async function MyAppointmentsPage({ searchParams }: { searchParams: Promise<{ deposit?: string }> }) {
  const { deposit } = await searchParams
  const supabase = await createClient()

  const user = await getSessionUser()
  if (!user) redirect('/auth/login?redirectTo=/mi-cuenta/citas')

  // One round of queries: own appointments (filtered through the customer
  // row, so owners/staff don't see their business's agenda here) + cards.
  const [{ data: apts }, { data: cardsData }] = await Promise.all([
    supabase
      .from('appointments')
      .select(`id, start_time, end_time, status, price, deposit_status, reschedule_count,
        customers!inner(user_id),
        employees(name, avatar_url),
        services(name, duration_minutes),
        businesses(name, slug, phone, cancellation_policy_hours),
        reviews(rating)`)
      .eq('customers.user_id', user.id)
      .order('start_time', { ascending: false }),
    supabase.rpc('my_loyalty_cards'),
  ])
  const loyaltyCards = (cardsData ?? []) as LoyaltyCard[]

  const now      = new Date()
  const all      = (apts ?? []) as Apt[]
  const upcoming = all.filter((a) =>
    ['pending', 'confirmed'].includes(a.status) && new Date(a.start_time) > now
  ).reverse()
  const past = all.filter((a) =>
    !['pending', 'confirmed'].includes(a.status) || new Date(a.start_time) <= now
  )

  const next = upcoming[0] ?? null
  const userName = user.user_metadata?.full_name ?? user.email

  return (
    <div className="min-h-dvh bg-[#f8f8f9]">
      <CustomerNav userName={userName} />

      <div className="mx-auto max-w-2xl px-4 py-8 space-y-8">

        {deposit === 'ok' && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            Señal pagada. Tu cita queda confirmada en cuanto el pago se procese (unos segundos).
          </div>
        )}

        {/* Next appointment hero */}
        {next ? (
          <div className="rounded-2xl bg-zinc-900 p-6 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-4">
              Próxima cita
            </p>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-3xl font-bold tabular-nums">
                  {formatTime(next.start_time)}
                </p>
                <p className="text-white/60 mt-1 capitalize">
                  {formatDate(next.start_time, "EEEE d 'de' MMMM")}
                </p>
              </div>
              <StatusBadge status={next.status as AppointmentStatus} />
            </div>
            <div className="mt-5 flex items-center gap-3">
              <Avatar
                src={getField<string>(next.employees, 'avatar_url')}
                name={getField<string>(next.employees, 'name') ?? 'P'}
                size="md"
              />
              <div>
                <p className="font-semibold">
                  {getField<string>(next.services, 'name')}
                </p>
                <p className="text-sm text-white/50">
                  con {getField<string>(next.employees, 'name')} ·{' '}
                  {getField<string>(next.businesses, 'name')}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-sm text-white/50">
                <Clock className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
                {formatDuration(getField<number>(next.services, 'duration_minutes') ?? 30)}
              </span>
              <span className="font-bold text-lg">{formatPrice(next.price)}</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              {canReschedule(next, now.getTime()) && <RescheduleLink apt={next} dark />}
              <CancelAppointment {...cancelProps(next, now.getTime())} dark />
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-zinc-200 bg-white p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100">
              <CalendarDays className="h-6 w-6 text-zinc-500" />
            </div>
            <p className="font-semibold text-zinc-700">Sin citas próximas</p>
            <p className="mt-1 text-sm text-zinc-500">Reserva tu próxima cita ahora</p>
            <Link
              href="/explorar"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
            >
              <Scissors className="h-4 w-4" />
              Explorar negocios
            </Link>
          </div>
        )}

        {/* Upcoming list (all except the first one shown in hero) */}
        {upcoming.length > 1 && (
          <section>
            <h2 className="mb-3 text-sm font-semibold text-zinc-500 uppercase tracking-wider">
              Más próximas
            </h2>
            <div className="space-y-2">
              {upcoming.slice(1).map((apt) => (
                <div key={apt.id} className="space-y-1.5">
                  <AppointmentRow apt={apt} />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4">
                    {canReschedule(apt, now.getTime()) && <RescheduleLink apt={apt} />}
                    <CancelAppointment {...cancelProps(apt, now.getTime())} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <LoyaltyCards cards={loyaltyCards} />

        {/* Past appointments */}
        {past.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-semibold text-zinc-500 uppercase tracking-wider">
              Historial
            </h2>
            <div className="overflow-hidden rounded-2xl border border-zinc-100 bg-white shadow-sm">
              <div className="divide-y divide-zinc-50">
                {past.map((apt) => {
                  const canRate = !['cancelled', 'no_show'].includes(apt.status) && apt.deposit_status !== 'pending'
                  return (
                    <div key={apt.id}>
                      <AppointmentRow apt={apt} muted />
                      {canRate && (
                        <div className="-mt-1 flex justify-end px-4 pb-3">
                          <RateAppointment
                            appointmentId={apt.id}
                            businessName={getField<string>(apt.businesses, 'name') ?? 'el negocio'}
                            rating={getField<number>(apt.reviews, 'rating')}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {/* Explore CTA */}
        <Link
          href="/explorar"
          className="flex items-center justify-between rounded-2xl border border-zinc-100 bg-white px-5 py-4 shadow-sm hover:shadow-md transition-shadow group"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900">
              <Scissors className="h-4 w-4 text-white" />
            </div>
            <div>
              <p className="font-semibold text-zinc-900">Explorar negocios</p>
              <p className="text-sm text-zinc-500">Descubre y reserva cerca de ti</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-zinc-500 group-hover:text-zinc-700 transition-colors" />
        </Link>
      </div>
    </div>
  )
}

function AppointmentRow({ apt, muted = false }: { apt: Apt; muted?: boolean }) {
  const empName  = getField<string>(apt.employees, 'name')
  const empAvatar= getField<string>(apt.employees, 'avatar_url')
  const svcName  = getField<string>(apt.services, 'name')
  const svcDur   = getField<number>(apt.services, 'duration_minutes')
  const bizName  = getField<string>(apt.businesses, 'name')
  const bizSlug  = getField<string>(apt.businesses, 'slug')

  return (
    <div className={`flex items-center gap-4 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm ${muted ? 'opacity-60' : ''}`}>
      {/* Date block */}
      <div className="w-12 shrink-0 text-center">
        <p className="text-[10px] font-semibold uppercase text-zinc-500 leading-none">
          {formatDate(apt.start_time, 'MMM')}
        </p>
        <p className="text-2xl font-bold text-zinc-900 leading-tight tabular-nums">
          {formatDate(apt.start_time, 'd')}
        </p>
        <p className="text-[10px] text-zinc-500 tabular-nums leading-none">
          {formatTime(apt.start_time)}
        </p>
      </div>

      <div className="h-10 w-px bg-zinc-100 shrink-0" />

      <Avatar src={empAvatar} name={empName ?? 'P'} size="sm" />

      <div className="min-w-0 flex-1">
        <p className="font-semibold text-zinc-900 truncate">{svcName}</p>
        <p className="text-xs text-zinc-500 truncate">
          {empName && `con ${empName}`}
          {bizName && ` · ${bizName}`}
        </p>
        {svcDur && (
          <p className="text-[10px] text-zinc-500 flex items-center gap-1 mt-0.5">
            <Clock className="h-3 w-3" />{formatDuration(svcDur)}
          </p>
        )}
      </div>

      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <StatusBadge status={apt.status as AppointmentStatus} />
        <span className="text-sm font-bold text-zinc-900">{formatPrice(apt.price)}</span>
      </div>
    </div>
  )
}

function getField<T>(val: unknown, key: string): T | null {
  const obj = Array.isArray(val) ? val[0] : val
  return obj ? (obj as Record<string, T>)[key] ?? null : null
}
