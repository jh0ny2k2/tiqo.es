'use server'

import { redirect } from 'next/navigation'
import { requireOwner } from '@/lib/business'
import { getBillingSubscription } from '@/lib/billing'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl, getStripe, isStripeConfigured, priceIdFor } from '@/lib/stripe'

/** Maps a Stripe failure to a short code the billing page can explain. */
function stripeErrorCode(err: unknown): string {
  const e = err as { code?: string; type?: string; message?: string }
  console.error('Stripe billing error', e?.type, e?.code, e?.message)
  if (e?.code === 'resource_missing' && e.message?.includes('price')) return 'price_missing'
  if (e?.code === 'resource_missing' && e.message?.includes('customer')) return 'customer_missing'
  if (e?.type === 'StripeAuthenticationError') return 'bad_key'
  if (e?.message?.includes('portal') || e?.message?.includes('configuration')) return 'portal_missing'
  return 'checkout'
}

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

  const createSession = async (existingCustomer: string | null | undefined) => {
    const customerId = await ensureCustomer(
      billingBusinessId,
      existingCustomer,
      ctx.user.email ?? undefined,
      ctx.business.name,
    )
    return getStripe().checkout.sessions.create({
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
  }

  let url: string | null = null
  try {
    try {
      url = (await createSession(billing?.stripe_customer_id)).url
    } catch (err) {
      // A customer saved in test mode doesn't exist with live keys (and vice versa):
      // forget it and create a fresh one in the current mode.
      if (billing?.stripe_customer_id && stripeErrorCode(err) === 'customer_missing') {
        await createServiceClient()
          .from('subscriptions')
          .update({ stripe_customer_id: null })
          .eq('business_id', billingBusinessId)
        url = (await createSession(null)).url
      } else {
        throw err
      }
    }
  } catch (err) {
    redirect(`/dashboard/billing?error=${stripeErrorCode(err)}`)
  }

  // redirect() throws, so it must stay outside the try/catch.
  redirect(url ?? '/dashboard/billing?error=checkout')
}

export async function openBillingPortal() {
  const ctx = await requireOwner()
  if (!isStripeConfigured()) redirect('/dashboard/billing?error=not_configured')

  const billing = await getBillingSubscription(ctx)
  if (!billing?.stripe_customer_id) redirect('/dashboard/billing')

  let url: string | null = null
  try {
    const portal = await getStripe().billingPortal.sessions.create({
      customer: billing.stripe_customer_id,
      return_url: `${appUrl()}/dashboard/billing`,
    })
    url = portal.url
  } catch (err) {
    redirect(`/dashboard/billing?error=${stripeErrorCode(err)}`)
  }
  redirect(url ?? '/dashboard/billing?error=checkout')
}
