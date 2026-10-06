import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { Avatar } from '@/components/ui/avatar'
import { Plus, Pencil, UserRound, Lock } from 'lucide-react'
import { EmployeeManager } from '@/components/dashboard/employee-manager'
import { UpgradeCard } from '@/components/dashboard/upgrade-card'
import { EmployeeAccess } from '@/components/dashboard/employee-access'
import { EmployeeActiveToggle } from '@/components/dashboard/employee-active-toggle'
import { EmployeeSchedule } from '@/components/dashboard/employee-schedule'
import type { BusinessHour, Employee, EmployeeHour } from '@/types/database'

interface EmpWithServices extends Employee {
  employee_services: {
    service_id: string
    duration_minutes: number | null
    services: { name: string; duration_minutes: number } | null
  }[]
  employee_hours: EmployeeHour[]
}

export default async function EmployeesPage() {
  const supabase = await createClient()
  const { businessId, plan } = await requireOwner()
  const membership = { business_id: businessId }

  const [{ data: empsRaw }, { data: svcsRaw }, { data: invitesRaw }, { data: bizHoursRaw }] = await Promise.all([
    supabase
      .from('employees')
      .select('*, employee_services(service_id, duration_minutes, services(name, duration_minutes)), employee_hours(*)')
      .eq('business_id', membership.business_id)
      .order('name'),
    supabase
      .from('services')
      .select('id, name, duration_minutes')
      .eq('business_id', membership.business_id)
      .eq('is_active', true),
    supabase
      .from('employee_invitations')
      .select('employee_id, email')
      .eq('business_id', membership.business_id)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString()),
    supabase
      .from('business_hours')
      .select('day_of_week, open_time, close_time, is_closed')
      .eq('business_id', membership.business_id),
  ])

  const employees = (empsRaw ?? []) as EmpWithServices[]
  const services  = (svcsRaw ?? []) as { id: string; name: string; duration_minutes: number }[]
  const businessHours = (bizHoursRaw ?? []) as Pick<BusinessHour, 'day_of_week' | 'open_time' | 'close_time' | 'is_closed'>[]
  const pendingInvites = new Map(
    ((invitesRaw ?? []) as { employee_id: string; email: string }[]).map((i) => [i.employee_id, i.email])
  )
  const canInvite = hasFeature(plan.plan, 'unlimited_employees')
  const active    = employees.filter((e) => e.is_active).length
  const atLimit   = !hasFeature(plan.plan, 'unlimited_employees') && active >= 1

  return (
    <div className="space-y-5 pb-24 lg:pb-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Empleados</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {active} activo{active !== 1 ? 's' : ''} de {employees.length}
          </p>
        </div>
        {atLimit ? (
          <Link
            href="/dashboard/billing"
            className="flex shrink-0 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            <Lock className="h-4 w-4 text-amber-500" />
            <span className="hidden sm:inline">Añadir empleado</span>
          </Link>
        ) : (
          <EmployeeManager
            businessId={membership.business_id}
            mode="create"
            availableServices={services}
            trigger={
              <button className="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors">
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Añadir empleado</span>
              </button>
            }
          />
        )}
      </div>

      {atLimit && (
        <UpgradeCard
          feature="unlimited_employees"
          title="Añade a todo tu equipo"
          description="Durante la prueba puedes tener 1 profesional activo. Con Pro añades todos los que necesites, cada uno con su agenda."
          compact
        />
      )}

      {/* Grid */}
      {employees.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-zinc-200 bg-white py-20 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100">
            <UserRound className="h-6 w-6 text-zinc-500" />
          </div>
          <div>
            <p className="font-semibold text-zinc-700">Sin empleados aún</p>
            <p className="mt-0.5 text-sm text-zinc-500">Añade los profesionales de tu negocio</p>
          </div>
          <EmployeeManager
            businessId={membership.business_id}
            mode="create"
            availableServices={services}
            trigger={
              <button className="flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors">
                <Plus className="h-4 w-4" />
                Añadir primer empleado
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {employees.map((emp) => (
            <div
              key={emp.id}
              className={`flex flex-col rounded-2xl border border-zinc-100 bg-white shadow-sm transition-shadow hover:shadow-md ${!emp.is_active ? 'opacity-60' : ''}`}
            >
              {/* Card body */}
              <div className="flex-1 p-5">
                <div className="flex items-start gap-3">
                  <Avatar src={emp.avatar_url} name={emp.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-zinc-900 truncate">{emp.name}</h3>
                      <span className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        emp.is_active
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-zinc-100 text-zinc-500'
                      }`}>
                        {emp.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                    {emp.bio && (
                      <p className="mt-1 text-sm text-zinc-500 line-clamp-2">{emp.bio}</p>
                    )}
                  </div>
                </div>

                {emp.employee_services.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Servicios
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {emp.employee_services.map((es) => (
                        <span
                          key={es.service_id}
                          className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600"
                        >
                          {es.services?.name ?? 'Servicio'}
                          {es.duration_minutes && es.duration_minutes !== es.services?.duration_minutes && (
                            <span className="text-zinc-500"> · {es.duration_minutes} min</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <EmployeeSchedule
                  employeeId={emp.id}
                  employeeName={emp.name}
                  hours={emp.employee_hours ?? []}
                  businessHours={businessHours}
                />

                <EmployeeAccess
                  employeeId={emp.id}
                  employeeEmail={emp.email}
                  hasAccess={Boolean(emp.user_id)}
                  pendingEmail={pendingInvites.get(emp.id) ?? null}
                  canInvite={canInvite}
                  isActive={emp.is_active}
                />
              </div>

              {/* Card footer */}
              <div className="flex items-start gap-2 border-t border-zinc-50 px-4 py-3">
                <div className="flex-1">
                  <EmployeeManager
                    businessId={membership.business_id}
                    mode="edit"
                    employee={emp}
                    availableServices={services}
                    trigger={
                      <button className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-200 transition-colors">
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    }
                  />
                </div>
                <EmployeeActiveToggle employeeId={emp.id} isActive={emp.is_active} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
