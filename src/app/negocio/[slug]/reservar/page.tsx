import { notFound, redirect } from 'next/navigation'
import { createClient, getSessionUser } from '@/lib/supabase/server'
import { BookingFlow } from '@/components/booking/booking-flow'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { PoweredByTiqo } from '@/components/powered-by-tiqo'
import { Logo } from '@/components/brand/logo'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ service?: string }>
}

export default async function BookingPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { service: serviceId } = await searchParams
  const supabase = await createClient()

  const user = await getSessionUser()

  if (!user) {
    redirect(`/auth/login?redirectTo=/negocio/${slug}/reservar${serviceId ? `?service=${serviceId}` : ''}`)
  }

  // Business and "am I already a customer here?" in parallel (one round trip).
  const [{ data: business }, { data: existingCustomer }] = await Promise.all([
    supabase
      .from('businesses')
      .select(`
        id, name, slug, timezone, cancellation_policy_hours, deposit_amount, stripe_charges_enabled, brand_color,
        services(*),
        business_hours(day_of_week, is_closed),
        employees(*, employee_services(service_id, duration_minutes), employee_hours(*))
      `)
      .eq('slug', slug)
      .eq('is_active', true)
      .single(),
    supabase
      .from('customers')
      .select('id, businesses!inner(slug)')
      .eq('businesses.slug', slug)
      .eq('user_id', user.id)
      .maybeSingle(),
  ])

  if (!business) notFound()

  const { data: effectivePlan } = await supabase.rpc('business_effective_plan', { bid: business.id })

  if (effectivePlan === 'expired') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4">
        <div className="max-w-sm text-center">
          <p className="text-lg font-semibold text-zinc-900">Reservas online no disponibles</p>
          <p className="mt-2 text-sm text-zinc-500">
            {business.name} no acepta reservas online en este momento. Contacta directamente con el negocio.
          </p>
          <Link href={`/negocio/${slug}`} className="mt-4 inline-block text-sm font-medium text-zinc-900 underline">
            Volver al negocio
          </Link>
        </div>
      </div>
    )
  }

  const depositAmount =
    effectivePlan === 'business' && business.stripe_charges_enabled ? business.deposit_amount ?? 0 : 0

  const activeServices = (business.services ?? []).filter((s: { is_active: boolean }) => s.is_active)
  const activeEmployees = (business.employees ?? []).filter((e: { is_active: boolean }) => e.is_active)

  // Ensure customer record exists for this business
  let customerId = existingCustomer?.id

  if (!customerId) {
    const { data: newCustomer, error: customerError } = await supabase
      .from('customers')
      .insert({
        business_id: business.id,
        user_id: user.id,
        name: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'Cliente',
        email: user.email,
      })
      .select('id')
      .single()

    if (customerError) {
      console.error('Error creating customer:', customerError)
    }
    customerId = newCustomer?.id
  }

  if (!customerId) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4">
        <div className="max-w-sm text-center">
          <p className="text-lg font-semibold text-zinc-900">No se pudo iniciar la reserva</p>
          <p className="mt-2 text-sm text-zinc-500">
            Hubo un problema al identificar tu cuenta. Intenta cerrar sesión y volver a entrar.
          </p>
          <Link href={`/negocio/${slug}`} className="mt-4 inline-block text-sm font-medium text-zinc-900 underline">
            Volver al negocio
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-zinc-50">
      <nav className="sticky top-0 z-40 border-b border-zinc-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link
            href={`/negocio/${slug}`}
            className="flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {business.name}
          </Link>
          <div className="flex items-center gap-1.5">
            <Logo size="sm" />
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-2xl px-4 py-8">
        <BookingFlow
          business={business}
          services={activeServices}
          employees={activeEmployees}
          initialServiceId={serviceId}
          customerId={customerId ?? ''}
          depositAmount={depositAmount}
          businessHours={business.business_hours ?? []}
        />
      </div>

      <PoweredByTiqo source="reserva" slug={slug} />
    </div>
  )
}
