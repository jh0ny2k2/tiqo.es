'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/modal'
import { Input, Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Employee } from '@/types/database'

const schema = z.object({
  name: z.string().min(1, 'Requerido'),
  bio: z.string().optional(),
  email: z.string().email('Email no válido').optional().or(z.literal('')),
  phone: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface EmployeeWithServices extends Employee {
  employee_services?: { service_id: string; duration_minutes?: number | null }[]
}

interface Props {
  businessId: string
  mode: 'create' | 'edit'
  employee?: EmployeeWithServices
  availableServices: { id: string; name: string; duration_minutes: number }[]
  trigger: React.ReactNode
}

export function EmployeeManager({ businessId, mode, employee, availableServices, trigger }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [selectedServices, setSelectedServices] = useState<Set<string>>(
    new Set(employee?.employee_services?.map((es) => es.service_id) ?? [])
  )
  // Own duration per service ('' = same as the service).
  const [durations, setDurations] = useState<Record<string, string>>(() =>
    Object.fromEntries((employee?.employee_services ?? []).filter((es) => es.duration_minutes).map((es) => [es.service_id, String(es.duration_minutes)]))
  )

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: employee
      ? { name: employee.name, bio: employee.bio ?? '', email: employee.email ?? '', phone: employee.phone ?? '' }
      : {},
  })

  const toggleService = (serviceId: string) => {
    setSelectedServices((prev) => {
      const next = new Set(prev)
      if (next.has(serviceId)) next.delete(serviceId)
      else next.add(serviceId)
      return next
    })
  }

  const onSubmit = async (data: FormData) => {
    setLoading(true)
    const supabase = createClient()

    let employeeId = employee?.id

    if (mode === 'edit' && employee) {
      await supabase
        .from('employees')
        .update({
          name: data.name,
          bio: data.bio || null,
          email: data.email || null,
          phone: data.phone || null,
        })
        .eq('id', employee.id)
    } else {
      const { data: newEmp, error: insertError } = await supabase
        .from('employees')
        .insert({
          business_id: businessId,
          name: data.name,
          bio: data.bio || null,
          email: data.email || null,
          phone: data.phone || null,
          is_active: true,
        })
        .select('id')
        .single()
      if (insertError) {
        setFormError(insertError.message.replace(/^PLAN_LIMIT:\s*/, ''))
        setLoading(false)
        return
      }
      employeeId = newEmp?.id
    }

    if (employeeId) {
      // Replace employee services
      await supabase.from('employee_services').delete().eq('employee_id', employeeId)
      if (selectedServices.size > 0) {
        await supabase.from('employee_services').insert(
          Array.from(selectedServices).map((serviceId) => {
            const own = parseInt(durations[serviceId] ?? '', 10)
            const base = availableServices.find((x) => x.id === serviceId)?.duration_minutes
            return {
              employee_id: employeeId!,
              service_id: serviceId,
              duration_minutes: own >= 5 && own <= 480 && own !== base ? own : null,
            }
          })
        )
      }
    }

    setLoading(false)
    setOpen(false)
    reset()
    router.refresh()
  }

  return (
    <>
      <div onClick={() => setOpen(true)}>{trigger}</div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={mode === 'create' ? 'Añadir empleado' : 'Editar empleado'}
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Nombre *"
            placeholder="Nombre completo"
            {...register('name')}
            error={errors.name?.message}
          />
          <Textarea
            label="Bio"
            placeholder="Breve descripción profesional..."
            {...register('bio')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Email"
              type="email"
              placeholder="email@ejemplo.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <Input
              label="Teléfono"
              placeholder="+34 600 000 000"
              {...register('phone')}
            />
          </div>

          {availableServices.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-zinc-700">Servicios que realiza</p>
              <div className="flex flex-wrap gap-2">
                {availableServices.map((svc) => {
                  const selected = selectedServices.has(svc.id)
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      className={cn(
                        'flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors',
                        selected
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 text-zinc-700 hover:border-zinc-400'
                      )}
                    >
                      {selected && <Check className="h-3 w-3" />}
                      {svc.name}
                    </button>
                  )
                })}
              </div>

              {selectedServices.size > 0 && (
                <div className="mt-3 rounded-xl border border-zinc-100 bg-zinc-50/60 p-3">
                  <p className="mb-2 text-xs font-medium text-zinc-600">
                    ¿Cuánto tarda? <span className="font-normal text-zinc-500">Déjalo vacío si es lo normal del servicio.</span>
                  </p>
                  <div className="space-y-1.5">
                    {availableServices.filter((svc) => selectedServices.has(svc.id)).map((svc) => (
                      <label key={svc.id} className="flex items-center gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate text-zinc-700">{svc.name}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={5}
                          max={480}
                          step={5}
                          value={durations[svc.id] ?? ''}
                          placeholder={String(svc.duration_minutes)}
                          onChange={(e) => setDurations((d) => ({ ...d, [svc.id]: e.target.value }))}
                          aria-label={`Duración de ${svc.name}`}
                          className="w-20 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-right text-sm focus:border-zinc-400 focus:outline-none"
                        />
                        <span className="w-7 text-xs text-zinc-500">min</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{formError}</p>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" fullWidth onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth loading={loading}>
              {mode === 'create' ? 'Añadir' : 'Guardar'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
