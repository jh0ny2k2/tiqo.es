import { createClient } from '@/lib/supabase/server'
import { getCurrentBusiness } from '@/lib/business'
import { Avatar } from '@/components/ui/avatar'
import { formatDate } from '@/lib/utils'

interface CustomerRow {
  id: string
  name: string
  email: string | null
  phone: string | null
  notes: string | null
  created_at: string
}

interface AptCountRow {
  customer_id: string
  start_time: string
}

export default async function CustomersPage() {
  const supabase = await createClient()
  const { businessId } = await getCurrentBusiness()
  const membership = { business_id: businessId }

  const [{ data: customersRaw }, { data: apts }] = await Promise.all([
    supabase
      .from('customers')
      .select('id, name, email, phone, notes, created_at')
      .eq('business_id', membership.business_id)
      .order('name'),
    supabase
      .from('appointments')
      .select('customer_id, start_time')
      .eq('business_id', membership.business_id)
      .neq('status', 'cancelled')
      .order('start_time', { ascending: false }),
  ])

  const customers = (customersRaw ?? []) as CustomerRow[]
  const aptRows = (apts ?? []) as AptCountRow[]

  const countByCustomer = aptRows.reduce<Record<string, { count: number; lastVisit: string }>>(
    (acc, apt) => {
      if (!acc[apt.customer_id]) {
        acc[apt.customer_id] = { count: 0, lastVisit: apt.start_time }
      }
      acc[apt.customer_id].count++
      if (apt.start_time > acc[apt.customer_id].lastVisit) {
        acc[apt.customer_id].lastVisit = apt.start_time
      }
      return acc
    },
    {}
  )

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      <div>
        <h1 className="text-xl font-bold text-zinc-900">Clientes</h1>
        <p className="text-sm text-zinc-500">{customers.length} clientes registrados</p>
      </div>

      <div className="rounded-2xl border border-zinc-100 bg-white shadow-sm overflow-hidden">
        {customers.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-zinc-500">Aún no tienes clientes</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-50">
            {customers.map((customer) => {
              const stats = countByCustomer[customer.id]

              return (
                <div key={customer.id} className="flex items-center gap-4 p-4 hover:bg-zinc-50 transition-colors">
                  <Avatar name={customer.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-zinc-900 truncate">{customer.name}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {customer.email && (
                        <span className="text-xs text-zinc-500 truncate">{customer.email}</span>
                      )}
                      {customer.phone && (
                        <span className="text-xs text-zinc-500">{customer.phone}</span>
                      )}
                    </div>
                  </div>

                  <div className="hidden sm:flex flex-col items-end gap-0.5 shrink-0">
                    {stats ? (
                      <>
                        <span className="text-sm font-semibold text-zinc-900">
                          {stats.count} {stats.count === 1 ? 'visita' : 'visitas'}
                        </span>
                        <span className="text-xs text-zinc-500">
                          Última: {formatDate(stats.lastVisit, 'd MMM')}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-zinc-500">Sin citas</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
