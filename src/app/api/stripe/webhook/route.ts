import type Stripe from 'stripe'
import { getStripe, planForPriceId } from '@/lib/stripe'
import { rewardReferrer } from '@/lib/referrals'
import { createServiceClient } from '@/lib/supabase/admin'
import { sendBookingConfirmation, sendNewBookingToBusiness } from '@/lib/booking-emails'

type DbStatus = 'active' | 'past_due' | 'cancelled'

function mapStatus(status: Stripe.Subscription.Status): DbStatus | null {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active'
    case 'past_due':
      return 'past_due'
    case 'canceled':
    case 'unpaid':
    case 'incomplete_expired':
      return 'cancelled'
    default:
      // 'incomplete' / 'paused': first payment not done yet, keep current access.
      return null
  }
}

async function syncSubscription(sub: Stripe.Subscription) {
  const businessId = sub.metadata?.business_id
  if (!businessId) return

  const status = mapStatus(sub.status)
  if (!status) return

  const admin = createServiceClient()
  const item = sub.items.data[0]
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id

  if (status === 'cancelled') {
    await admin
      .from('subscriptions')
      .update({
        plan: 'free',
        status: 'cancelled',
        stripe_subscription_id: null,
        stripe_customer_id: customerId,
        current_period_end: new Date().toISOString(),
      })
      .eq('business_id', businessId)
      // A late event for an old subscription must not cancel a newer one.
      .eq('stripe_subscription_id', sub.id)
    return
  }

  const plan = planForPriceId(item?.price.id) ?? (sub.metadata?.plan as 'pro' | 'business' | undefined)
  if (!plan) {
    console.error('Stripe webhook: unknown price', item?.price.id)
    return
  }

  const base = {
    business_id: businessId,
    plan,
    status,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    current_period_start: item ? new Date(item.current_period_start * 1000).toISOString() : null,
    current_period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
  }
  const extra = {
    billing_interval: item?.price.recurring?.interval === 'year' ? 'year' : 'month',
    // Scheduled cancellation ("se cancelará el…") and retention pauses.
    cancel_at: sub.cancel_at ? new Date(sub.cancel_at * 1000).toISOString() : null,
    paused_until: sub.pause_collection?.resumes_at ? new Date(sub.pause_collection.resumes_at * 1000).toISOString() : null,
  }

  let { error } = await admin.from('subscriptions').upsert({ ...base, ...extra }, { onConflict: 'business_id' })
  // Columns from migrations 020/022 not created yet: never lose the essential sync.
  if (error && (error.code === 'PGRST204' || error.code === '42703')) {
    console.error('subscriptions: missing columns, run migrations 020 and 022', error.message)
    ;({ error } = await admin.from('subscriptions').upsert(base, { onConflict: 'business_id' }))
  }
  if (error) throw error

  // First payment of a business that came through an invitation → reward the inviter.
  if (status === 'active') await rewardReferrer(businessId)
}

async function handleDepositPaid(session: Stripe.Checkout.Session) {
  const appointmentId = session.metadata?.appointment_id
  if (!appointmentId || session.payment_status !== 'paid') return

  const admin = createServiceClient()
  const { data: updated } = await admin
    .from('appointments')
    .update({ deposit_status: 'paid', status: 'confirmed' })
    .eq('id', appointmentId)
    .eq('deposit_status', 'pending')
    .neq('status', 'cancelled')
    .select('id')
  if (updated?.length) {
    await Promise.all([sendBookingConfirmation(appointmentId), sendNewBookingToBusiness(appointmentId)])
  }
}

async function handleDepositExpired(session: Stripe.Checkout.Session) {
  const appointmentId = session.metadata?.appointment_id
  if (!appointmentId) return

  // Free the slot if the customer never paid.
  await createServiceClient()
    .from('appointments')
    .update({ status: 'cancelled', deposit_status: 'none' })
    .eq('id', appointmentId)
    .eq('deposit_status', 'pending')
    .eq('stripe_checkout_session_id', session.id)
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const signature = request.headers.get('stripe-signature')
  if (!secret || !signature) {
    return new Response('Webhook not configured', { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret)
  } catch (err) {
    console.error('Stripe webhook signature failed', err)
    return new Response('Invalid signature', { status: 400 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        if (session.mode === 'subscription' && session.subscription) {
          const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id
          await syncSubscription(await getStripe().subscriptions.retrieve(subId))
        } else if (session.mode === 'payment' && session.metadata?.type === 'deposit') {
          await handleDepositPaid(session)
        }
        break
      }
      case 'checkout.session.expired': {
        const session = event.data.object
        if (session.metadata?.type === 'deposit') await handleDepositExpired(session)
        break
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await syncSubscription(event.data.object)
        break
      case 'account.updated': {
        const account = event.data.object
        await createServiceClient()
          .from('businesses')
          .update({ stripe_charges_enabled: Boolean(account.charges_enabled) })
          .eq('stripe_account_id', account.id)
        break
      }
    }
  } catch (err) {
    console.error(`Stripe webhook handler failed for ${event.type}`, err)
    return new Response('Handler error', { status: 500 })
  }

  return Response.json({ received: true })
}
