import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Phone } from 'lucide-react'
import { createClient, getSessionUser } from '@/lib/supabase/server'
import { CustomerNav } from '@/components/customer/customer-nav'
import { Avatar } from '@/components/ui/avatar'
import { RescheduleFlow } from '@/components/customer/reschedule-flow'
import { formatDate, formatTime } from '@/lib/utils'

interface Apt {
  id: string
  start_time: string
  status: string
  deposit_status: string
  reschedule_count: number
  service_id: string
  employee_id: string
  services: { name: string; duration_minutes: number } | null
  employees: {
    name: string
    avatar_url: string | null
    employee_hours: { day_of_week: number; start_time: string; end_time: string; is_day_off: boolean }[]
  } | null
  businesses: {
    name: string
    phone: string | null
    cancellation_policy_hours: number
    business_hours: { day_of_week: number; is_closed: boolean }[]
  } | null
}

// Server component: rendered once per request, so reading the clock is safe.
function requestTime(): number {
  return Date.now()
}

export default async function ReschedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getSessionUser()
  if (!user) redirect(`/auth/login?redirectTo=/mi-cuenta/citas/${id}/cambiar`)

  const supabase = await createClient()
  // RLS: customers only read their own appointments.
  const { data } = await supabase
    .from('appointments')
    .select(`id, start_time, status, deposit_status, reschedule_count, service_id, employee_id,
      services(name, duration_minutes),
      employees(name, avatar_url, employee_hours(day_of_week, start_time, end_time, is_day_off)),
      businesses(name, phone, cancellation_policy_hours, business_hours(day_of_week, is_closed))`)
    .eq('id', id)
    .maybeSingle()

  const apt = data as unknown as Apt | null
  if (!apt || !apt.businesses || !apt.services) notFound()

  const biz = apt.businesses
  const policy = biz.cancellation_policy_hours ?? 0
  const blocked =
    !['pending', 'confirmed'].includes(apt.status) || apt.deposit_status === 'pending'
      ? 'Esta cita ya no se puede cambiar.'
      : new Date(apt.start_time).getTime() - policy * 3_600_000 < requestTime()
        ? `Solo se puede cambiar online con ${policy} h de antelación.`
        : apt.reschedule_count >= 2
          ? 'Ya has cambiado esta cita 2 veces.'
          : null

  const userName = user.user_metadata?.full_name ?? user.email

  return (
    <div className="min-h-dvh bg-[#f8f8f9]">
      <CustomerNav userName={userName} />
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
        <Link href="/mi-cuenta/citas" className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900">
          <ArrowLeft className="h-4 w-4" /> Mis citas
        </Link>

        <div className="flex items-center gap-3 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
          <Avatar src={apt.employees?.avatar_url ?? null} name={apt.employees?.name ?? 'P'} size="md" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-zinc-900">{apt.services.name} · {biz.name}</p>
            <p className="truncate text-sm text-zinc-500">
              Con {apt.employees?.name ?? 'el equipo'} · ahora: <span className="capitalize">{formatDate(apt.start_time, "EEEE d MMM")}</span>, {formatTime(apt.start_time)}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          {blocked ? (
            <div className="py-6 text-center">
              <p className="text-lg font-bold text-zinc-900">No se puede cambiar online</p>
              <p className="mt-1 text-sm text-zinc-500">{blocked}{biz.phone ? ' Llama al negocio y te ayudan:' : ''}</p>
              {biz.phone && (
                <a href={`tel:${biz.phone}`} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white">
                  <Phone className="h-4 w-4" /> {biz.phone}
                </a>
              )}
            </div>
          ) : (
            <RescheduleFlow
              appointmentId={apt.id}
              employeeId={apt.employee_id}
              serviceId={apt.service_id}
              durationMinutes={apt.services.duration_minutes}
              currentStart={apt.start_time}
              employeeHours={apt.employees?.employee_hours ?? []}
              businessHours={biz.business_hours ?? []}
            />
          )}
        </div>
        {!blocked && (
          <p className="text-center text-xs text-zinc-500">
            Mismo servicio y mismo profesional. Puedes cambiar cada cita hasta 2 veces{policy > 0 ? `, y hasta ${policy} h antes` : ''}.
          </p>
        )}
      </div>
    </div>
  )
}
