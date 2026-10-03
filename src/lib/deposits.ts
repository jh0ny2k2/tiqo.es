import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'
import { getStripe, isStripeConfigured } from '@/lib/stripe'

interface DepositState {
  id: string
  deposit_status: string
  stripe_checkout_session_id: string | null
}

/**
 * After an appointment is cancelled: closes an unpaid deposit checkout, or
 * refunds a paid deposit (pulling it back from the shop's connected account).
 */
export async function releaseDeposit(apt: DepositState): Promise<{ refunded: boolean; refundFailed: boolean }> {
  if (!apt.stripe_checkout_session_id || !isStripeConfigured()) {
    return { refunded: false, refundFailed: apt.deposit_status === 'paid' }
  }

  const stripe = getStripe()
  const admin = createServiceClient()
  try {
    if (apt.deposit_status === 'pending') {
      await stripe.checkout.sessions.expire(apt.stripe_checkout_session_id)
      await admin.from('appointments').update({ deposit_status: 'none' }).eq('id', apt.id)
      return { refunded: false, refundFailed: false }
    }
    if (apt.deposit_status === 'paid') {
      const session = await stripe.checkout.sessions.retrieve(apt.stripe_checkout_session_id)
      const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
      if (!pi) return { refunded: false, refundFailed: true }
      await stripe.refunds.create(
        { payment_intent: pi, reverse_transfer: true },
        // Retrying the same cancellation must never refund twice.
        { idempotencyKey: `deposit-refund-${apt.id}` },
      )
      await admin.from('appointments').update({ deposit_status: 'refunded' }).eq('id', apt.id)
      return { refunded: true, refundFailed: false }
    }
  } catch (err) {
    console.error('releaseDeposit failed', err)
    return { refunded: false, refundFailed: apt.deposit_status === 'paid' }
  }
  return { refunded: false, refundFailed: false }
}
