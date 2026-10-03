import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { CurrentBusiness } from '@/lib/business'
import type { SubscriptionRow } from '@/lib/plans'

export interface BillingSubscription extends SubscriptionRow {
  business_id: string
}

/**
 * The subscription row that carries the owner's Stripe billing. With several
 * locations only one of them holds the paid subscription.
 */
export async function getBillingSubscription(ctx: CurrentBusiness): Promise<BillingSubscription | null> {
  const ownedIds = ctx.memberships.filter((m) => m.role === 'owner').map((m) => m.business_id)
  if (ownedIds.length === 0) return null

  const supabase = await createClient()
  const { data } = await supabase
    .from('subscriptions')
    .select('business_id, plan, status, current_period_end, stripe_customer_id, stripe_subscription_id')
    .in('business_id', ownedIds)

  const rows = (data ?? []) as BillingSubscription[]
  return (
    rows.find((r) => r.stripe_subscription_id) ??
    rows.find((r) => r.stripe_customer_id) ??
    rows.find((r) => r.business_id === ctx.businessId) ??
    null
  )
}
