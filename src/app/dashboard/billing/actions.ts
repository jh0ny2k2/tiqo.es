'use server'

import { redirect } from 'next/navigation'
import { requireOwner } from '@/lib/business'
import { getBillingSubscription } from '@/lib/billing'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl, getStripe, isStripeConfigured, priceIdFor } from '@/lib/stripe'

async function ensureCustomer(businessId: string, existing: string | null | undefined, email: string | undefined, name: string) {
  if (existing) return existing
  const customer = await getStripe().customers.create({
    email,
    name,
    metadata: { business_id: businessId },
  })
  // Upsert: businesses created before the onboarding RPC may lack a row.
  await createServiceClient()
    .from('subscriptions')
    .upsert({ business_id: businessId, stripe_customer_id: customer.id }, { onConflict: 'business_id' })
  return customer.id
}

export async function startCheckout(plan: 'pro' | 'business') {
  const ctx = await requireOwner()
  const priceId = priceIdFor(plan)
  if (!isStripeConfigured() || !priceId) redirect('/dashboard/billing?error=not_configured')

  const billing = await getBillingSubscription(ctx)
  const billingBusinessId = billing?.business_id ?? ctx.businessId

  // Already paying: plan changes and cancellations go through the portal.
  if (billing?.stripe_subscription_id && billing.status !== 'cancelled') {
    await openBillingPortal()
  }

  const customerId = await ensureCustomer(
    billingBusinessId,
    billing?.stripe_customer_id,
    ctx.user.email ?? undefined,
    ctx.business.name,
  )

  const session = await getStripe().checkout.sessions.create({
    mode: 'subscription',
    // Managed Payments (Stripe as merchant of record) can't coexist with the
    // Connect platform used for deposits, so Tiqo sells as itself.
    managed_payments: { enabled: false },
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: billingBusinessId,
    metadata: { business_id: billingBusinessId, plan },
    subscription_data: { metadata: { business_id: billingBusinessId, plan } },
    allow_promotion_codes: true,
    success_url: `${appUrl()}/dashboard/billing?success=1`,
    cancel_url: `${appUrl()}/dashboard/billing?cancelled=1`,
  })

  if (!session.url) redirect('/dashboard/billing?error=checkout')
  redirect(session.url)
}

export async function openBillingPortal() {
  const ctx = await requireOwner()
  if (!isStripeConfigured()) redirect('/dashboard/billing?error=not_configured')

  const billing = await getBillingSubscription(ctx)
  if (!billing?.stripe_customer_id) redirect('/dashboard/billing')

  const portal = await getStripe().billingPortal.sessions.create({
    customer: billing.stripe_customer_id,
    return_url: `${appUrl()}/dashboard/billing`,
  })
  redirect(portal.url)
}
