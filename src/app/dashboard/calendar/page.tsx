import { createClient } from '@/lib/supabase/server'
import { getCurrentBusiness } from '@/lib/business'
import { inAppTz } from '@/lib/utils'
import { WeekCalendar } from '@/components/dashboard/week-calendar'
import { formatISO, subWeeks, addWeeks, startOfWeek, endOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'

interface CalendarApt {
  id: string
  start_time: string
  end_time: string
  status: string
  price: number
  employees: { id: string; name: string; avatar_url: string | null } | null
  services: { name: string } | null
  customers: { name: string } | null
}

export default async function CalendarPage() {
  const supabase = await createClient()
  const { businessId: business_id, role, employeeId } = await getCurrentBusiness()
  const isStaff = role === 'employee'

  let employeesQuery = supabase
    .from('employees')
    .select('id, name, avatar_url, employee_services(service_id)')
    .eq('business_id', business_id)
    .eq('is_active', true)
  // Staff only manage their own agenda (RLS already limits their appointments).
  if (isStaff) employeesQuery = employeesQuery.eq('id', employeeId ?? '00000000-0000-0000-0000-000000000000')

  const now = new Date()
  const from = formatISO(startOfWeek(subWeeks(now, 3), { locale: es, in: inAppTz }))
  const to   = formatISO(endOfWeek(addWeeks(now, 3), { locale: es, in: inAppTz }))

  const [{ data: apts }, { data: emps }, { data: svcs }, { data: custs }] = await Promise.all([
    supabase
      .from('appointments')
      .select(`id, start_time, end_time, status, price,
        employees(id, name, avatar_url),
        services(name),
        customers(name)`)
      .eq('business_id', business_id)
      .gte('start_time', from)
      .lte('start_time', to)
      .neq('status', 'cancelled')
      .order('start_time'),

    employeesQuery,

    supabase
      .from('services')
      .select('id, name, duration_minutes, price')
      .eq('business_id', business_id)
      .eq('is_active', true)
      .order('name'),

    supabase
      .from('customers')
      .select('id, name, phone, email')
      .eq('business_id', business_id)
      .order('name')
      .limit(200),
  ])

  return (
    <div className="space-y-4 pb-20 lg:pb-0">
      <div>
        <h1 className="text-xl font-bold text-zinc-900">{isStaff ? 'Mi agenda' : 'Calendario'}</h1>
        <p className="text-sm text-zinc-500">{isStaff ? 'Tus citas de la semana' : 'Vista semanal de citas'}</p>
      </div>
      <WeekCalendar
        appointments={(apts ?? []) as unknown as CalendarApt[]}
        employees={(emps ?? []) as unknown as { id: string; name: string; avatar_url: string | null; employee_services: { service_id: string }[] }[]}
        services={(svcs ?? []) as { id: string; name: string; duration_minutes: number; price: number }[]}
        customers={(custs ?? []) as { id: string; name: string; phone: string | null; email: string | null }[]}
        businessId={business_id}
        defaultView={isStaff ? 'day' : 'week'}
      />
    </div>
  )
}
