import { createClient } from '@/lib/supabase/server'
import { getCurrentBusiness } from '@/lib/business'
import { startOfDay, endOfDay, startOfWeek, endOfWeek, formatISO, getHours } from 'date-fns'
import { es } from 'date-fns/locale'
import { format } from 'date-fns'
import { CalendarCheck, TrendingUp, Clock, Users, ArrowRight, CalendarPlus } from 'lucide-react'
import { StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { formatPrice, formatTime, formatDuration, inAppTz } from '@/lib/utils'
import type { AppointmentStatus } from '@/types/database'
import Link from 'next/link'
import { PushPrompt } from '@/components/dashboard/push-prompt'
import { OnboardingChecklist, type OnboardingStep } from '@/components/dashboard/onboarding-checklist'

interface AptRow {
  id: string; start_time: string; end_time: string; status: string; price: number; notes: string | null
  employees: { name: string; avatar_url: string | null } | null
  services: { name: string; duration_minutes: number } | null
  customers: { name: string; phone: string | null } | null
}

interface OnboardingBiz {
  slug: string
  logo_url: string | null
  cover_url: string | null
  onboarding: Record<string, string> | null
}

/** "Primeros pasos" for owners; null once done or dismissed. */
async function loadOnboarding(supabase: Awaited<ReturnType<typeof createClient>>, businessId: string) {
  const { data: biz } = await supabase
    .from('businesses')
    .select('slug, logo_url, cover_url, onboarding')
    .eq('id', businessId)
    .single<OnboardingBiz>()
  if (!biz || biz.onboarding?.dismissed) return null

  const [{ count: services }, { data: team }, { count: bookings }] = await Promise.all([
    supabase.from('services').select('id', { count: 'exact', head: true }).eq('business_id', businessId).eq('is_active', true),
    supabase.from('employees').select('id, employee_services(service_id)').eq('business_id', businessId).eq('is_active', true),
    supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
  ])
  const flags = biz.onboarding ?? {}
  const hasTeam = (team ?? []).some((e) => (e.employee_services as unknown[] | null)?.length)

  const steps: OnboardingStep[] = [
    {
      key: 'photos', title: 'Pon tu logo y una foto del local', done: Boolean(biz.logo_url || biz.cover_url),
      text: 'Es lo primero que ven tus clientes. Una buena foto da confianza para reservar.',
      href: '/dashboard/settings', cta: 'Subir fotos',
    },
    {
      key: 'hours', title: 'Revisa tu horario', done: Boolean(flags.hours), flag: 'hours',
      text: 'Hemos puesto de lunes a viernes de 9:00 a 19:00 y sábados por la mañana. Ajústalo a tu horario real.',
      href: '/dashboard/settings', cta: 'Revisar horario',
    },
    {
      key: 'services', title: 'Añade tus servicios', done: (services ?? 0) > 0,
      text: 'Corte, barba, tinte… con su precio y lo que duran. Es lo que tus clientes eligen al reservar.',
      href: '/dashboard/services', cta: 'Añadir servicios',
    },
    {
      key: 'team', title: 'Añade quién atiende', done: hasTeam,
      text: 'Aunque trabajes solo, añádete a ti mismo y marca los servicios que haces.',
      href: '/dashboard/employees', cta: 'Añadir profesional',
    },
    {
      key: 'test', title: 'Haz una reserva de prueba', done: (bookings ?? 0) > 0,
      text: 'Reserva como si fueras un cliente para ver cómo funciona. Luego puedes cancelarla.',
      href: `/negocio/${biz.slug}`, cta: 'Ir a mi página',
    },
    {
      key: 'share', title: 'Comparte tu enlace', done: Boolean(flags.shared),
      text: 'Ponlo en tu Instagram, Google y WhatsApp. Desde tu página también puedes descargar un QR para el local.',
    },
  ]
  if (steps.every((st) => st.done)) return null

  const publicUrl = `${(process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')}/negocio/${biz.slug}`
  return { steps, publicUrl }
}

function greeting(hour: number) {
  if (hour < 14) return 'Buenos días'
  if (hour < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

export default async function DashboardHome() {
  const supabase = await createClient()
  const { user, businessId, role } = await getCurrentBusiness()
  const isStaff = role === 'employee'
  const now        = new Date()
  const todayStart = formatISO(startOfDay(now, { in: inAppTz }))
  const todayEnd   = formatISO(endOfDay(now, { in: inAppTz }))
  const weekStart  = formatISO(startOfWeek(now, { locale: es, in: inAppTz }))
  const weekEnd    = formatISO(endOfWeek(now, { locale: es, in: inAppTz }))

  const onboardingPromise = isStaff ? Promise.resolve(null) : loadOnboarding(supabase, businessId)

  const [todayRes, weekRes, nextRes, completedTodayRes, todayFullRes] = await Promise.all([
    supabase.from('appointments').select('id, status, price').eq('business_id', businessId)
      .gte('start_time', todayStart).lte('start_time', todayEnd).neq('status', 'cancelled'),

    supabase.from('appointments').select('id, price').eq('business_id', businessId)
      .gte('start_time', weekStart).lte('start_time', weekEnd).neq('status', 'cancelled'),

    supabase.from('appointments')
      .select(`id, start_time, end_time, status, price,
        employees(name, avatar_url), services(name, duration_minutes), customers(name)`)
      .eq('business_id', businessId).gte('start_time', formatISO(now))
      .not('status', 'in', '(cancelled,completed)').order('start_time').limit(1).single(),

    supabase.from('appointments').select('id').eq('business_id', businessId)
      .gte('start_time', todayStart).lte('start_time', todayEnd).eq('status', 'completed'),

    supabase.from('appointments')
      .select(`id, start_time, end_time, status, price, notes,
        employees(name, avatar_url), services(name, duration_minutes), customers(name, phone)`)
      .eq('business_id', businessId)
      .gte('start_time', todayStart).lte('start_time', todayEnd).neq('status', 'cancelled')
      .order('start_time'),
  ])

  const todayApts   = (todayRes.data ?? []) as { id: string; status: string; price: number }[]
  const weekApts    = (weekRes.data ?? []) as { price: number }[]
  const nextApt     = nextRes.data as AptRow | null
  const todayFull   = (todayFullRes.data ?? []) as unknown as AptRow[]
  const weekRevenue = weekApts.reduce((sum, a) => sum + (a.price ?? 0), 0)
  const completedToday = (completedTodayRes.data ?? []).length

  const stats = [
    {
      label: 'Citas hoy',
      value: todayApts.length,
      sub: `${completedToday} completadas`,
      icon: CalendarCheck,
      accent: 'from-blue-500/10 to-blue-500/5',
      iconColor: 'text-blue-500',
    },
    {
      label: isStaff ? 'Tus ingresos semana' : 'Ingresos semana',
      value: formatPrice(weekRevenue),
      sub: `${weekApts.length} citas`,
      icon: TrendingUp,
      accent: 'from-emerald-500/10 to-emerald-500/5',
      iconColor: 'text-emerald-500',
    },
    {
      label: 'Pendientes hoy',
      value: todayApts.filter((a) => a.status === 'confirmed' || a.status === 'pending').length,
      sub: 'por atender',
      icon: Clock,
      accent: 'from-violet-500/10 to-violet-500/5',
      iconColor: 'text-violet-500',
    },
    {
      label: 'Citas semana',
      value: weekApts.length,
      sub: 'en total',
      icon: Users,
      accent: 'from-amber-500/10 to-amber-500/5',
      iconColor: 'text-amber-500',
    },
  ]

  const name = (user.user_metadata?.full_name as string)?.split(' ')[0] ?? 'ahí'
  const onboarding = await onboardingPromise

  return (
    <div className="space-y-6 pb-24 lg:pb-6">

      {/* Greeting */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            {greeting(getHours(now, { in: inAppTz }))}, {name}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 capitalize">
            {format(now, "EEEE d 'de' MMMM", { locale: es, in: inAppTz })}
          </p>
        </div>
        <Link
          href="/dashboard/calendar"
          className="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors"
        >
          <CalendarPlus className="h-4 w-4" />
          <span className="hidden sm:inline">Nueva cita</span>
        </Link>
      </div>

      {onboarding && <OnboardingChecklist steps={onboarding.steps} publicUrl={onboarding.publicUrl} />}
      <PushPrompt />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${stat.accent} border border-zinc-100 bg-white p-4 shadow-sm`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-2xl font-bold tracking-tight text-zinc-900">{stat.value}</p>
                <p className="mt-0.5 text-xs font-medium text-zinc-500">{stat.label}</p>
                <p className="text-[11px] text-zinc-500 mt-1">{stat.sub}</p>
              </div>
              <div className={`rounded-xl p-2 bg-white/60 ${stat.iconColor}`}>
                <stat.icon className="h-4 w-4" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main content */}
      <div className="grid gap-5 lg:grid-cols-3">

        {/* Today's appointments timeline */}
        <div className="lg:col-span-2 rounded-2xl border border-zinc-100 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-50">
            <h2 className="font-semibold text-zinc-900">Agenda de hoy</h2>
            <Link href="/dashboard/appointments" className="flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors">
              Ver todas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {todayFull.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100">
                <CalendarCheck className="h-5 w-5 text-zinc-500" />
              </div>
              <p className="text-sm font-medium text-zinc-500">Sin citas para hoy</p>
              <p className="text-xs text-zinc-500">Disfruta el día libre</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-50">
              {todayFull.map((apt) => {
                const emp  = Array.isArray(apt.employees)  ? apt.employees[0]  : apt.employees
                const svc  = Array.isArray(apt.services)   ? apt.services[0]   : apt.services
                const cust = Array.isArray(apt.customers)  ? apt.customers[0]  : apt.customers
                const isPast = new Date(apt.end_time) < now

                return (
                  <div
                    key={apt.id}
                    className={`flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-zinc-50 ${isPast ? 'opacity-50' : ''}`}
                  >
                    {/* Time */}
                    <div className="w-12 shrink-0 text-center">
                      <p className="text-sm font-bold tabular-nums text-zinc-900">{formatTime(apt.start_time)}</p>
                      <p className="text-[10px] text-zinc-500 tabular-nums">{formatTime(apt.end_time)}</p>
                    </div>

                    {/* Divider dot */}
                    <div className="flex flex-col items-center gap-0.5 shrink-0">
                      <div className={`h-2 w-2 rounded-full ${apt.status === 'completed' ? 'bg-emerald-400' : apt.status === 'confirmed' ? 'bg-blue-400' : 'bg-zinc-300'}`} />
                    </div>

                    <Avatar src={emp?.avatar_url ?? null} name={emp?.name ?? 'E'} size="sm" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-900">{cust?.name ?? 'Cliente'}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {svc?.name}
                        {svc?.duration_minutes && ` · ${formatDuration(svc.duration_minutes)}`}
                        {emp?.name && ` · ${emp.name}`}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-sm font-bold text-zinc-900">{formatPrice(apt.price)}</span>
                      <StatusBadge status={apt.status as AppointmentStatus} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4">

          {/* Next appointment */}
          <div className="rounded-2xl border border-zinc-100 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-zinc-50 px-5 py-4">
              <h2 className="font-semibold text-zinc-900">Próxima cita</h2>
            </div>
            {!nextApt ? (
              <div className="flex flex-col items-center gap-2 py-10">
                <Clock className="h-8 w-8 text-zinc-200" />
                <p className="text-sm text-zinc-500">Sin citas pendientes</p>
              </div>
            ) : (() => {
              const emp  = Array.isArray(nextApt.employees)  ? nextApt.employees[0]  : nextApt.employees
              const svc  = Array.isArray(nextApt.services)   ? nextApt.services[0]   : nextApt.services
              const cust = Array.isArray(nextApt.customers)  ? nextApt.customers[0]  : nextApt.customers
              return (
                <div className="px-5 py-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl font-bold tabular-nums text-zinc-900">{formatTime(nextApt.start_time)}</span>
                    <StatusBadge status={nextApt.status as AppointmentStatus} />
                  </div>
                  <div className="flex items-center gap-3">
                    <Avatar src={emp?.avatar_url ?? null} name={emp?.name ?? 'E'} size="md" />
                    <div>
                      <p className="font-semibold text-zinc-900">{cust?.name ?? 'Cliente'}</p>
                      <p className="text-sm text-zinc-500">{svc?.name}</p>
                      <p className="text-xs text-zinc-500">con {emp?.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2.5">
                    <span className="text-sm text-zinc-500">Total</span>
                    <span className="font-bold text-zinc-900">{formatPrice(nextApt.price)}</span>
                  </div>
                </div>
              )
            })()}
          </div>

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-2">
            {(isStaff
              ? [
                  { href: '/dashboard/calendar', icon: '📅', label: 'Mi agenda' },
                  { href: '/dashboard/appointments', icon: '📋', label: 'Mis citas' },
                ]
              : [
                  { href: '/dashboard/calendar', icon: '📅', label: 'Calendario' },
                  { href: '/dashboard/customers', icon: '👥', label: 'Clientes' },
                  { href: '/dashboard/services', icon: '✂️', label: 'Servicios' },
                  { href: '/dashboard/settings', icon: '⚙️', label: 'Ajustes' },
                ]
            ).map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-zinc-100 bg-white p-3.5 text-center shadow-sm hover:border-zinc-200 hover:shadow-md transition-all"
              >
                <span className="text-xl">{link.icon}</span>
                <span className="text-xs font-medium text-zinc-700">{link.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
