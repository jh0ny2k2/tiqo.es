import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { AbsenceManager, type Absence } from '@/components/dashboard/absence-manager'

export default async function AbsencesPage() {
  const supabase = await createClient()
  const { businessId } = await requireOwner()

  const [{ data: emps }, { data: blocks }] = await Promise.all([
    supabase.from('employees').select('id, name').eq('business_id', businessId).eq('is_active', true).order('name'),
    supabase
      .from('blocked_times')
      .select('id, employee_id, start_time, end_time, reason')
      .eq('business_id', businessId)
      .gte('end_time', new Date().toISOString())
      .order('start_time'),
  ])

  return (
    <div className="max-w-3xl space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Ausencias</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Vacaciones, festivos o descansos. En esos huecos nadie podrá reservar online.
        </p>
      </div>
      <AbsenceManager
        businessId={businessId}
        employees={(emps ?? []) as { id: string; name: string }[]}
        absences={(blocks ?? []) as Absence[]}
      />
    </div>
  )
}
