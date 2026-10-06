import 'server-only'
import Stripe from 'stripe'
import type { BillingInterval, PlanId } from '@/lib/plans'
import { createServiceClient } from '@/lib/supabase/admin'

let client: Stripe | null = null

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY)
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('STRIPE_SECRET_KEY no está configurada')
  client ??= new Stripe(key)
  return client
}

export function priceIdFor(plan: Exclude<PlanId, 'free'>, interval: BillingInterval = 'month'): string | undefined {
  if (interval === 'year') return plan === 'pro' ? process.env.STRIPE_PRICE_PRO_YEARLY : process.env.STRIPE_PRICE_BUSINESS_YEARLY
  return plan === 'pro' ? process.env.STRIPE_PRICE_PRO : process.env.STRIPE_PRICE_BUSINESS
}

export function planForPriceId(priceId: string | undefined | null): Exclude<PlanId, 'free'> | null {
  if (!priceId) return null
  if (priceId === process.env.STRIPE_PRICE_PRO || priceId === process.env.STRIPE_PRICE_PRO_YEARLY) return 'pro'
  if (priceId === process.env.STRIPE_PRICE_BUSINESS || priceId === process.env.STRIPE_PRICE_BUSINESS_YEARLY) return 'business'
  return null
}

/** Whether the annual prices are set up (otherwise the toggle is hidden). */
export function hasYearlyPrices(): boolean {
  return Boolean(process.env.STRIPE_PRICE_PRO_YEARLY && process.env.STRIPE_PRICE_BUSINESS_YEARLY)
}

/** Pull Connect status from Stripe so settings are correct right after onboarding. */
export async function syncStripeAccountStatus(businessId: string, accountId: string): Promise<boolean> {
  if (!isStripeConfigured()) return false
  try {
    const account = await getStripe().accounts.retrieve(accountId)
    const enabled = Boolean(account.charges_enabled)
    await createServiceClient()
      .from('businesses')
      .update({ stripe_charges_enabled: enabled })
      .eq('id', businessId)
    return enabled
  } catch (err) {
    console.error('Stripe account sync failed', err)
    return false
  }
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')
}
