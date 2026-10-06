import { createClient } from '@/lib/supabase/server'
import { getCurrentBusiness } from '@/lib/business'
import { formatDate, inAppTz, zonedDateTime } from '@/lib/utils'
import { WeekCalendar } from '@/components/dashboard/week-calendar'
import { addDays, format, formatISO, isValid, startOfWeek } from 'date-fns'

interface CalendarApt {
  id: string
  start_time: string
  end_time: string
  status: string
  price: number
  employees: { id: string; name: string; avatar_url: string | null } | null
  services: { name: string } | null
  customers: { id: string; name: string } | null
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** ?fecha=yyyy-MM-dd (any day of the wanted week); defaults to today. */
function pickDate(raw: string | undefined): string {
  const today = formatDate(new Date(), 'yyyy-MM-dd')
  if (!raw || !DATE_RE.test(raw)) return today
  const d = zonedDateTime(raw, '12:00')
  const year = d.getFullYear()
  return isValid(d) && year >= 2000 && year <= 2100 && formatDate(d, 'yyyy-MM-dd') === raw ? raw : today
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const selectedDate = pickDate((await searchParams).fecha)
  const supabase = await createClient()
  const { businessId: business_id, role, employeeId } = await getCurrentBusiness()
  const isStaff = role === 'employee'

  let employeesQuery = supabase
    .from('employees')
    .select('id, name, avatar_url, employee_services(service_id, duration_minutes)')
    .eq('business_id', business_id)
    .eq('is_active', true)
  // Staff only manage their own agenda (RLS already limits their appointments).
  if (isStaff) employeesQuery = employeesQuery.eq('id', employeeId ?? '00000000-0000-0000-0000-000000000000')

  // Only the week on screen: navigating loads the next one (no ±3-week limit).
  const monday = startOfWeek(zonedDateTime(selectedDate, '12:00'), { weekStartsOn: 1, in: inAppTz })
  const weekStart = format(monday, 'yyyy-MM-dd', { in: inAppTz })
  const from = formatISO(zonedDateTime(weekStart, '00:00'))
  const to   = formatISO(addDays(zonedDateTime(weekStart, '00:00'), 7, { in: inAppTz }))

  const [{ data: apts }, { data: emps }, { data: svcs }, { data: custs }, { data: blocks }, { data: confirmedRows }] = await Promise.all([
    supabase
      .from('appointments')
      .select(`id, start_time, end_time, status, price,
        employees(id, name, avatar_url),
        services(name),
        customers(id, name)`)
      .eq('business_id', business_id)
      .gte('start_time', from)
      .lt('start_time', to)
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

    // Absences overlapping the loaded range (RLS: staff of this business only).
    supabase
      .from('blocked_times')
      .select('id, employee_id, start_time, end_time, reason')
      .eq('business_id', business_id)
      .lt('start_time', to)
      .gt('end_time', from),

    // Appointments the customer confirmed from the reminder (✓).
    supabase
      .from('appointments')
      .select('id')
      .eq('business_id', business_id)
      .gte('start_time', from)
      .lt('start_time', to)
      .not('customer_confirmed_at', 'is', null),
  ])

  // Staff only see their own absences plus the whole-business ones.
  const visibleBlocks = ((blocks ?? []) as { id: string; employee_id: string | null; start_time: string; end_time: string; reason: string | null }[])
    .filter((b) => !isStaff || !b.employee_id || b.employee_id === employeeId)

  return (
    <div className="space-y-4 pb-20 lg:pb-0">
      <div>
        <h1 className="text-xl font-bold text-zinc-900">{isStaff ? 'Mi agenda' : 'Calendario'}</h1>
        <p className="text-sm text-zinc-500">{isStaff ? 'Tus citas de la semana' : 'Vista semanal de citas'}</p>
      </div>
      <WeekCalendar
        weekStart={weekStart}
        selectedDate={selectedDate}
        appointments={(apts ?? []) as unknown as CalendarApt[]}
        employees={(emps ?? []) as unknown as { id: string; name: string; avatar_url: string | null; employee_services: { service_id: string }[] }[]}
        services={(svcs ?? []) as { id: string; name: string; duration_minutes: number; price: number }[]}
        customers={(custs ?? []) as { id: string; name: string; phone: string | null; email: string | null }[]}
        businessId={business_id}
        defaultView={isStaff ? 'day' : 'week'}
        blocks={visibleBlocks}
        canManageBusiness={!isStaff}
        ownEmployeeId={isStaff ? employeeId ?? null : null}
        customerConfirmedIds={((confirmedRows ?? []) as { id: string }[]).map((r) => r.id)}
      />
    </div>
  )
}
