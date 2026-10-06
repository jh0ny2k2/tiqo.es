'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { slugify } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/input'
import { ArrowRight } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { claimReferral } from './actions'

const schema = z.object({
  businessName: z.string().min(2, 'Mínimo 2 caracteres').max(80, 'Máximo 80 caracteres'),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  description: z.string().max(500, 'Máximo 500 caracteres').optional(),
})

type FormData = z.infer<typeof schema>

export default function OnboardingPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const businessName = watch('businessName') ?? ''
  const slug = slugify(businessName)

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    const supabase = createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/auth/login')
      return
    }

    const finalSlug = slug || `negocio-${Date.now()}`

    const { data: result, error } = await supabase.rpc('create_business', {
      p_name: data.businessName,
      p_slug: finalSlug,
      p_phone: data.phone || null,
      p_address: data.address || null,
      p_city: data.city || null,
      p_description: data.description || null,
      p_category: 'barbershop',
    })

    if (error) {
      if (error.message?.includes('slug') || error.code === '23505') {
        setServerError('Ya existe un negocio con ese nombre. Prueba con otro.')
      } else {
        setServerError('Error al crear el negocio. Inténtalo de nuevo.')
      }
      return
    }

    if (!result) {
      setServerError('Error inesperado. Inténtalo de nuevo.')
      return
    }

    // Invited by another business? Adds the extra trial month (never blocks onboarding).
    await claimReferral().catch(() => false)
    router.push('/dashboard')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 mb-6">
            <Logo size="md" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900">Configura tu negocio</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            En 2 minutos estás listo para recibir reservas
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label="Nombre del negocio *"
              placeholder="Ej: Barbería Clásica Madrid"
              {...register('businessName')}
              error={errors.businessName?.message}
            />

            {businessName.length > 1 && (
              <div className="rounded-xl bg-zinc-50 px-3 py-2.5 text-sm text-zinc-500">
                Tu URL pública:{' '}
                <span className="font-mono font-medium text-zinc-900">
                  tiqo.es/negocio/{slug}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Input label="Teléfono" placeholder="+34 600 000 000" type="tel" {...register('phone')} />
              <Input label="Ciudad" placeholder="Madrid" {...register('city')} />
            </div>

            <Input label="Dirección" placeholder="Calle Mayor 1" {...register('address')} />

            <Textarea
              label="Descripción"
              placeholder="Cuéntanos sobre tu negocio..."
              {...register('description')}
              error={errors.description?.message}
            />

            {serverError && (
              <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">{serverError}</p>
            )}

            <Button type="submit" fullWidth loading={isSubmitting} size="lg" className="gap-2">
              Crear mi negocio
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-zinc-500">
          Podrás editar todos los datos más tarde desde el panel de control
        </p>
      </div>
    </div>
  )
}
