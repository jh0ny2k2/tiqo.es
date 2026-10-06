import { Check, Sparkles, AlertCircle, CheckCircle2, LifeBuoy, CreditCard } from 'lucide-react'
import { requireOwner } from '@/lib/business'
import { getBillingSubscription } from '@/lib/billing'
import Link from 'next/link'
import { PLANS, formatPlanPrice, hasFeature, yearlyMonthlyCents, yearlySavingCents, type PlanId } from '@/lib/plans'
import { hasYearlyPrices, isStripeConfigured } from '@/lib/stripe'
import { formatDate, formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { startCheckout, openBillingPortal } from './actions'
import { CancelFlow, ResumeSubscription } from '@/components/dashboard/cancel-flow'

interface Props {
  searchParams: Promise<{ success?: string; cancelled?: string; error?: string; periodo?: string }>
}

const ORDER: PlanId[] = ['free', 'pro', 'business']

// Shown to the owner; the technical hints help when switching Stripe test/live keys.
const BILLING_ERRORS: Record<string, string> = {
  not_configured: 'Los pagos todavía no están configurados en la plataforma.',
  price_missing: 'No se encuentra el precio del plan en Stripe. Revisa que STRIPE_PRICE_PRO / STRIPE_PRICE_BUSINESS sean del mismo modo (prueba o real) que STRIPE_SECRET_KEY.',
  bad_key: 'La clave de Stripe no es válida. Revisa STRIPE_SECRET_KEY.',
  customer_missing: 'Tu cliente de Stripe no existe en este modo. Pulsa de nuevo para crear uno nuevo.',
  portal_missing: 'El portal de clientes de Stripe no está activado en este modo.',
  checkout: 'No pudimos iniciar el pago. Inténtalo de nuevo en unos minutos.',
}

export default async function BillingPage({ searchParams }: Props) {
  const params = await searchParams
  const ctx = await requireOwner()
  const { plan } = ctx
  const billing = await getBillingSubscription(ctx)
  const stripeReady = isStripeConfigured()
  const isPaying = Boolean(billing?.stripe_subscription_id) && (plan.plan === 'pro' || plan.plan === 'business')
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL
  const yearlyAvailable = hasYearlyPrices()
  const yearly = yearlyAvailable && params.periodo === 'anual'
  const payingYearly = isPaying && billing?.billing_interval === 'year'
  const cancelAt = isPaying ? (billing as { cancel_at?: string | null } | null)?.cancel_at ?? null : null
  const pausedUntil = isPaying ? (billing as { paused_until?: string | null } | null)?.paused_until ?? null : null

  const currentName = plan.expired ? 'Sin plan activo' : PLANS[plan.plan as PlanId].name

  return (
    <div className="space-y-6 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Plan y facturación</h1>
        <p className="mt-0.5 text-sm text-zinc-500">Elige el plan que mejor encaja con tu negocio</p>
      </div>

      {/* Notices */}
      {params.success && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {isPaying
            ? `¡Listo! Tu plan ${currentName} ya está activo.`
            : 'Pago recibido. Estamos activando tu plan, recarga la página en unos segundos.'}
        </div>
      )}
      {params.cancelled && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          No se ha realizado ningún cargo. Puedes elegir un plan cuando quieras.
        </div>
      )}
      {(params.error || !stripeReady) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {!stripeReady
            ? 'Los pagos todavía no están configurados en la plataforma (faltan las claves de Stripe).'
            : BILLING_ERRORS[params.error ?? ''] ?? 'No pudimos iniciar el pago. Inténtalo de nuevo en unos minutos.'}
        </div>
      )}

      {/* Current plan */}
      <div className="flex flex-col gap-4 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className={cn(
            'flex h-12 w-12 items-center justify-center rounded-2xl',
            plan.expired ? 'bg-red-50' : plan.isTrial ? 'bg-amber-50' : 'bg-zinc-900'
          )}>
            <Sparkles className={cn('h-5 w-5', plan.expired ? 'text-red-500' : plan.isTrial ? 'text-amber-500' : 'text-white')} />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Plan actual</p>
            <p className="text-lg font-bold text-zinc-900">{currentName}</p>
            <p className="text-sm text-zinc-500">
              {plan.expired && 'Tu prueba ha terminado. Elige un plan para seguir.'}
              {plan.isTrial && `Prueba gratuita · quedan ${plan.trialDaysLeft} día${plan.trialDaysLeft !== 1 ? 's' : ''}`}
              {isPaying && plan.status === 'past_due' && 'Hay un pago pendiente. Actualiza tu tarjeta para no perder el acceso.'}
              {isPaying && plan.status !== 'past_due' && billing?.current_period_end &&
                `${payingYearly ? 'Pago anual · ' : ''}Se renueva el ${formatDate(billing.current_period_end, "d 'de' MMMM 'de' yyyy")}`}
            </p>
          </div>
        </div>
        {billing?.stripe_customer_id && stripeReady && (
          <form action={openBillingPortal}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors sm:w-auto"
            >
              <CreditCard className="h-4 w-4" />
              Gestionar suscripción y facturas
            </button>
          </form>
        )}
      </div>

      {cancelAt && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-100 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-zinc-900">Tu suscripción se cancelará el {formatDate(cancelAt, "d 'de' MMMM")}</p>
            <p className="text-sm text-zinc-600">Hasta entonces todo sigue funcionando. Después tu página dejará de aceptar reservas online.</p>
          </div>
          <ResumeSubscription />
        </div>
      )}
      {pausedUntil && !cancelAt && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">
          <span className="font-semibold text-zinc-900">Pago en pausa</span> hasta el {formatDate(pausedUntil, "d 'de' MMMM")}. Todo sigue funcionando y no se te cobra nada hasta entonces.
        </div>
      )}

      {/* Monthly payers: nudge to the annual plan */}
      {isPaying && !payingYearly && !cancelAt && yearlyAvailable && plan.status !== 'past_due' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-zinc-900">Pásate al pago anual y ahorra {formatPrice(yearlySavingCents(PLANS[plan.plan as 'pro' | 'business']))}</p>
            <p className="text-sm text-zinc-600">Pagas 10 meses y tienes 12. Se cambia desde “Gestionar suscripción” y se descuenta lo que ya has pagado este mes.</p>
          </div>
          <form action={openBillingPortal}>
            <button type="submit" className="w-full whitespace-nowrap rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 sm:w-auto">
              Cambiar a anual
            </button>
          </form>
        </div>
      )}

      {/* Monthly / yearly */}
      {yearlyAvailable && (
        <div className="flex justify-center">
          <div className="inline-flex items-center rounded-xl bg-zinc-100 p-1 text-sm font-medium">
            <Link href="/dashboard/billing" scroll={false} className={cn('rounded-lg px-4 py-1.5', !yearly ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500')}>
              Mensual
            </Link>
            <Link href="/dashboard/billing?periodo=anual" scroll={false} className={cn('flex items-center gap-1.5 rounded-lg px-4 py-1.5', yearly ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500')}>
              Anual <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">2 meses gratis</span>
            </Link>
          </div>
        </div>
      )}

      {/* Plans */}
      <div className="grid gap-4 lg:grid-cols-3">
        {ORDER.map((id) => {
          const p = PLANS[id]
          const isCurrent = !plan.expired && plan.plan === id
          const highlight = id === 'pro'
          const paid = id !== 'free'

          return (
            <div
              key={id}
              className={cn(
                'relative flex flex-col rounded-2xl border p-6',
                highlight ? 'border-zinc-900 bg-zinc-900 text-white shadow-xl' : 'border-zinc-100 bg-white shadow-sm',
              )}
            >
              {highlight && (
                <span className="absolute -top-3 left-6 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-zinc-900">
                  Más popular
                </span>
              )}
              <p className={cn('text-sm font-semibold', highlight ? 'text-white' : 'text-zinc-900')}>{p.name}</p>
              <p className={cn('text-xs', highlight ? 'text-zinc-500' : 'text-zinc-500')}>{p.tagline}</p>
              <p className="mt-4 text-4xl font-black tracking-tight">
                {id === 'free' ? 'Gratis' : `${formatPlanPrice(yearly ? p.yearlyPriceCents : p.priceCents)}€`}
                {paid && <span className="text-sm font-normal text-zinc-500">{yearly ? ' /año' : ' /mes'}</span>}
              </p>
              {paid && yearly && (
                <p className={cn('mt-1 text-xs font-semibold', highlight ? 'text-emerald-400' : 'text-emerald-600')}>
                  {formatPrice(yearlyMonthlyCents(p))}/mes · ahorras {formatPrice(yearlySavingCents(p))}
                </p>
              )}
              {paid && <p className="mt-0.5 text-xs text-zinc-500">IVA incluido · factura con tu NIF/CIF</p>}

              <ul className="mt-5 flex-1 space-y-2.5">
                {p.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-sm">
                    <Check className={cn('mt-0.5 h-4 w-4 shrink-0', highlight ? 'text-emerald-400' : 'text-emerald-500')} />
                    <span className={highlight ? 'text-zinc-300' : 'text-zinc-600'}>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                {isCurrent ? (
                  <div className={cn(
                    'rounded-xl py-2.5 text-center text-sm font-semibold',
                    highlight ? 'bg-white/10 text-white' : 'bg-zinc-100 text-zinc-600'
                  )}>
                    Plan actual
                  </div>
                ) : !paid ? (
                  <div className="rounded-xl py-2.5 text-center text-xs text-zinc-500">
                    Solo disponible al registrarte
                  </div>
                ) : (
                  <form action={isPaying ? openBillingPortal : startCheckout.bind(null, id as 'pro' | 'business', yearly ? 'year' : 'month')}>
                    <button
                      type="submit"
                      disabled={!stripeReady}
                      className={cn(
                        'w-full rounded-xl py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                        highlight ? 'bg-white text-zinc-900 hover:bg-zinc-100' : 'bg-zinc-900 text-white hover:bg-zinc-700'
                      )}
                    >
                      {isPaying ? `Cambiar a ${p.name}` : `Elegir ${p.name}${yearly ? ' anual' : ''}`}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <p className="text-center text-xs text-zinc-500">Sin permanencia: puedes cancelar cuando quieras.</p>
        {isPaying && !cancelAt && <CancelFlow periodEnd={billing?.current_period_end ?? null} />}
      </div>

      {/* Priority support */}
      {hasFeature(plan.plan, 'priority_support') && supportEmail && (
        <div className="flex items-start gap-3 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
            <LifeBuoy className="h-4 w-4 text-emerald-600" />
          </div>
          <div>
            <p className="font-semibold text-zinc-900">Soporte prioritario</p>
            <p className="text-sm text-zinc-500">
              Escríbenos a <span className="font-medium text-zinc-900">{supportEmail}</span> indicando el nombre de tu negocio y tu consulta irá por delante.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
