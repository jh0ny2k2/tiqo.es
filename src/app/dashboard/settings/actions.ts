'use server'

import { redirect } from 'next/navigation'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl, getStripe, isStripeConfigured } from '@/lib/stripe'

export async function connectStripeAccount() {
  const ctx = await requireOwner()
  if (!hasFeature(ctx.plan.plan, 'deposits')) redirect('/dashboard/billing')
  if (!isStripeConfigured()) redirect('/dashboard/settings?stripe=not_configured')

  const stripe = getStripe()
  const admin = createServiceClient()

  const { data: biz } = await admin
    .from('businesses')
    .select('id, name, email, stripe_account_id')
    .eq('id', ctx.businessId)
    .single()
  if (!biz) redirect('/dashboard/settings')

  let accountId = biz.stripe_account_id as string | null
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: 'express',
      country: 'ES',
      email: biz.email ?? ctx.user.email ?? undefined,
      business_profile: { name: biz.name },
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      metadata: { business_id: biz.id },
    })
    accountId = account.id
    await admin.from('businesses').update({ stripe_account_id: accountId }).eq('id', biz.id)
  }

  const link = await stripe.accountLinks.create({
    account: accountId,
    type: 'account_onboarding',
    refresh_url: `${appUrl()}/dashboard/settings?stripe=refresh`,
    return_url: `${appUrl()}/dashboard/settings?stripe=return`,
  })
  redirect(link.url)
}

export async function openStripeDashboard() {
  const ctx = await requireOwner()
  const admin = createServiceClient()
  const { data: biz } = await admin
    .from('businesses')
    .select('stripe_account_id')
    .eq('id', ctx.businessId)
    .single()
  if (!biz?.stripe_account_id || !isStripeConfigured()) redirect('/dashboard/settings')

  const login = await getStripe().accounts.createLoginLink(biz.stripe_account_id)
  redirect(login.url)
}
