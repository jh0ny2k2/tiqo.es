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
import type { Service } from '@/types/database'

const schema = z.object({
  name: z.string().min(1, 'Requerido'),
  description: z.string().optional(),
  price: z.string().min(1),
  duration_minutes: z.string().min(1),
})

type FormData = {
  name: string
  description?: string
  price: string
  duration_minutes: string
}

interface Props {
  businessId: string
  mode: 'create' | 'edit' | 'toggle'
  service?: Service
  trigger: React.ReactNode
}

export function ServiceManager({ businessId, mode, service, trigger }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: service
      ? {
          name: service.name,
          description: service.description ?? '',
          price: String(service.price / 100),
          duration_minutes: String(service.duration_minutes),
        }
      : { duration_minutes: '30' },
  })

  const handleToggle = async () => {
    if (!service) return
    setLoading(true)
    const supabase = createClient()
    await supabase
      .from('services')
      .update({ is_active: !service.is_active })
      .eq('id', service.id)
    setLoading(false)
    router.refresh()
  }

  const onSubmit = async (data: FormData) => {
    setLoading(true)
    const supabase = createClient()
    const priceNum = Math.round((parseFloat(data.price) || 0) * 100)
    const durationNum = parseInt(data.duration_minutes, 10) || 30

    if (mode === 'edit' && service) {
      await supabase
        .from('services')
        .update({
          name: data.name,
          description: data.description || null,
          price: priceNum,
          duration_minutes: durationNum,
        } as Record<string, unknown>)
        .eq('id', service.id)
    } else {
      await supabase.from('services').insert({
        business_id: businessId,
        name: data.name,
        description: data.description || null,
        price: priceNum,
        duration_minutes: durationNum,
        is_active: true,
      } as Record<string, unknown>)
    }

    setLoading(false)
    setOpen(false)
    reset()
    router.refresh()
  }

  if (mode === 'toggle') {
    return (
      <div onClick={handleToggle}>{trigger}</div>
    )
  }

  return (
    <>
      <div onClick={() => setOpen(true)}>{trigger}</div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={mode === 'create' ? 'Nuevo servicio' : 'Editar servicio'}
        description="Configura los detalles del servicio"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Nombre del servicio *"
            placeholder="Corte de pelo"
            {...register('name')}
            error={errors.name?.message}
          />
          <Textarea
            label="Descripción"
            placeholder="Descripción breve del servicio..."
            {...register('description')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Precio (€) *"
              type="number"
              step="0.50"
              min="0"
              placeholder="15.00"
              {...register('price')}
              error={errors.price?.message}
            />
            <Input
              label="Duración (min) *"
              type="number"
              min="5"
              step="5"
              placeholder="30"
              {...register('duration_minutes')}
              error={errors.duration_minutes?.message}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" fullWidth onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth loading={loading}>
              {mode === 'create' ? 'Crear servicio' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
