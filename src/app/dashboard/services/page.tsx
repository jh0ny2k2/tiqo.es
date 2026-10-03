import { createClient } from '@/lib/supabase/server'
import { requireOwner } from '@/lib/business'
import { formatPrice, formatDuration } from '@/lib/utils'
import { Clock, Plus, Pencil, EyeOff, Eye, Scissors } from 'lucide-react'
import { ServiceManager } from '@/components/dashboard/service-manager'
import type { Service } from '@/types/database'

export default async function ServicesPage() {
  const supabase = await createClient()
  const { businessId } = await requireOwner()
  const membership = { business_id: businessId }

  const { data: svcsRaw } = await supabase
    .from('services')
    .select('*')
    .eq('business_id', membership.business_id)
    .order('name')

  const services = (svcsRaw ?? []) as Service[]
  const active   = services.filter((s) => s.is_active).length

  return (
    <div className="space-y-5 pb-24 lg:pb-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Servicios</h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {active} activo{active !== 1 ? 's' : ''} de {services.length}
          </p>
        </div>
        <ServiceManager
          businessId={membership.business_id}
          mode="create"
          trigger={
            <button className="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nuevo servicio</span>
            </button>
          }
        />
      </div>

      {/* Grid */}
      {services.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-zinc-200 bg-white py-20 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100">
            <Scissors className="h-6 w-6 text-zinc-400" />
          </div>
          <div>
            <p className="font-semibold text-zinc-700">Sin servicios aún</p>
            <p className="mt-0.5 text-sm text-zinc-400">Añade los servicios que ofreces a tus clientes</p>
          </div>
          <ServiceManager
            businessId={membership.business_id}
            mode="create"
            trigger={
              <button className="flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 transition-colors">
                <Plus className="h-4 w-4" />
                Crear primer servicio
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <div
              key={service.id}
              className={`group flex flex-col rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
                service.is_active ? 'border-zinc-100' : 'border-zinc-100 opacity-60'
              }`}
            >
              {/* Card body */}
              <div className="flex-1 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-zinc-900 leading-snug">{service.name}</h3>
                  <span className={`shrink-0 mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    service.is_active
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-zinc-100 text-zinc-500'
                  }`}>
                    {service.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                {service.description && (
                  <p className="mt-1.5 text-sm text-zinc-500 line-clamp-2">{service.description}</p>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-1 text-sm text-zinc-400">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(service.duration_minutes)}
                  </div>
                  <span className="text-xl font-bold text-zinc-900">{formatPrice(service.price)}</span>
                </div>
              </div>

              {/* Card footer — actions */}
              <div className="flex items-center gap-2 border-t border-zinc-50 px-4 py-3">
                <ServiceManager
                  businessId={membership.business_id}
                  mode="edit"
                  service={service}
                  trigger={
                    <button className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-200 transition-colors">
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                  }
                />
                <ServiceManager
                  businessId={membership.business_id}
                  mode="toggle"
                  service={service}
                  trigger={
                    service.is_active ? (
                      <button className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100 transition-colors">
                        <EyeOff className="h-3.5 w-3.5" />
                        Desactivar
                      </button>
                    ) : (
                      <button className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 transition-colors">
                        <Eye className="h-3.5 w-3.5" />
                        Activar
                      </button>
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
