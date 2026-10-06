import { createClient, getSessionUser } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { isStripeConfigured, syncStripeAccountStatus } from '@/lib/stripe'
import { BusinessSettingsForm } from '@/components/dashboard/business-settings-form'
import { HoursSettingsForm } from '@/components/dashboard/hours-settings-form'
import { DepositSettings } from '@/components/dashboard/deposit-settings'
import { NotificationSettings } from '@/components/dashboard/notification-settings'
import { LoyaltySettings } from '@/components/dashboard/loyalty-settings'
import { isEmailConfigured } from '@/lib/notifications'
import { UpgradeCard } from '@/components/dashboard/upgrade-card'
import type { Business, BusinessHour } from '@/types/database'

interface Props {
  searchParams: Promise<{ stripe?: string }>
}

export default async function SettingsPage({ searchParams }: Props) {
  const { stripe: stripeParam } = await searchParams
  const supabase = await createClient()
  const { businessId, plan } = await requireOwner()

  const [{ data: bizRaw }, { data: hoursRaw }, user] = await Promise.all([
    supabase.from('businesses').select('*').eq('id', businessId).single(),
    supabase.from('business_hours').select('*').eq('business_id', businessId).order('day_of_week'),
    getSessionUser(),
  ])

  const business = bizRaw as Business | null
  const hours = (hoursRaw ?? []) as BusinessHour[]
  if (!business) redirect('/auth/onboarding')

  const canDeposit = hasFeature(plan.plan, 'deposits')
  let chargesEnabled = business.stripe_charges_enabled
  if (canDeposit && business.stripe_account_id && (!chargesEnabled || stripeParam === 'return')) {
    chargesEnabled = await syncStripeAccountStatus(business.id, business.stripe_account_id)
  }

  return (
    <div className="space-y-6 pb-20 lg:pb-0 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-zinc-900">Configuración</h1>
        <p className="text-sm text-zinc-500">Gestiona los datos de tu negocio</p>
      </div>

      <BusinessSettingsForm business={business} canBrand={hasFeature(plan.plan, 'branding')} />
      <HoursSettingsForm businessId={business.id} hours={hours} />
      <LoyaltySettings
        businessId={business.id}
        enabled={business.loyalty_enabled ?? false}
        visits={business.loyalty_visits ?? 10}
        reward={business.loyalty_reward ?? 'Un corte gratis'}
      />
      <NotificationSettings
        businessId={business.id}
        notifyBusiness={business.notify_new_booking ?? true}
        notifyEmployee={business.notify_employee_new_booking ?? true}
        askForReviews={business.ask_for_reviews ?? true}
        weeklyReport={business.weekly_report ?? true}
        inbox={business.email || user?.email || null}
        emailConfigured={isEmailConfigured()}
      />

      {canDeposit ? (
        <DepositSettings
          businessId={business.id}
          depositAmount={business.deposit_amount}
          hasAccount={Boolean(business.stripe_account_id)}
          chargesEnabled={chargesEnabled}
          stripeConfigured={isStripeConfigured()}
          notice={stripeParam}
        />
      ) : (
        <UpgradeCard
          feature="deposits"
          title="Cobra una señal al reservar"
          description="Pide un pago por adelantado con tarjeta para confirmar la cita y reduce las faltas sin avisar. El dinero llega directamente a tu cuenta."
        />
      )}
    </div>
  )
}
