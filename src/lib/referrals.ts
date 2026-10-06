import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { PLANS } from '@/lib/plans'
import { formatPrice } from '@/lib/utils'
import { LEGAL } from '@/lib/legal'
import { appUrl } from '@/lib/stripe'
import { isEmailConfigured, sendEmail, trialEmailHtml } from '@/lib/notifications'
import { REFERRAL_BONUS_DAYS } from '@/lib/referral-code'

const DAY_MS = 86_400_000

interface SubRow {
  business_id: string
  plan: string
  status: string
  current_period_end: string | null
  stripe_customer_id: string | null
  billing_interval?: string | null
}

/**
 * The invited business just started paying: give the inviter their free month.
 * - Paying inviter → credit on their Stripe balance (next invoice is cheaper).
 * - Inviter in trial or expired → 30 more days of trial.
 * Claimed with a conditional update, so webhook retries never reward twice.
 */
export async function rewardReferrer(payingBusinessId: string): Promise<void> {
  const admin = createServiceClient()
  try {
    const { data: paying } = await admin.from('businesses').select('owner_id').eq('id', payingBusinessId).maybeSingle()
    if (!paying) return
    const { data: owned } = await admin.from('businesses').select('id, name').eq('owner_id', paying.owner_id)
    const ownedIds = (owned ?? []).map((b) => b.id as string)
    if (ownedIds.length === 0) return

    const { data: referral } = await admin
      .from('referrals')
      .update({ status: 'rewarded', rewarded_at: new Date().toISOString() })
      .in('referred_business_id', ownedIds)
      .eq('status', 'signed_up')
      .select('id, referrer_owner_id, referred_business_id')
      .maybeSingle()
    if (!referral) return

    const invitedName = (owned ?? []).find((b) => b.id === referral.referred_business_id)?.name ?? 'otra barbería'
    const { data: inviterBiz } = await admin.from('businesses').select('id, name').eq('owner_id', referral.referrer_owner_id)
    const inviterIds = (inviterBiz ?? []).map((b) => b.id as string)
    const { data: subsData } = inviterIds.length
      ? await admin.from('subscriptions').select('*').in('business_id', inviterIds)
      : { data: [] }
    const subs = (subsData ?? []) as SubRow[]

    let reward: 'stripe_credit' | 'trial_extension'
    let rewardText: string
    const paid = subs.find((s) => (s.plan === 'pro' || s.plan === 'business') && (s.status === 'active' || s.status === 'past_due') && s.stripe_customer_id)

    try {
      if (paid) {
        const plan = PLANS[paid.plan as 'pro' | 'business']
        const amount = paid.billing_interval === 'year' ? Math.round(plan.yearlyPriceCents / 12) : plan.priceCents
        await getStripe().customers.createBalanceTransaction(paid.stripe_customer_id!, {
          amount: -amount,
          currency: 'eur',
          description: `Mes gratis por recomendar Tiqo a ${invitedName}`,
          metadata: { referral_id: referral.id },
        })
        reward = 'stripe_credit'
        rewardText = `Te hemos descontado ${formatPrice(amount)} (un mes de tu plan ${plan.name}) de tu próxima factura.`
      } else {
        const trial = subs
          .filter((s) => s.plan === 'free' && s.current_period_end)
          .sort((a, b) => (b.current_period_end! > a.current_period_end! ? 1 : -1))[0]
        if (!trial) throw new Error('inviter has no subscription row')
        const from = Math.max(Date.now(), new Date(trial.current_period_end!).getTime())
        const until = new Date(from + REFERRAL_BONUS_DAYS * DAY_MS).toISOString()
        const { error } = await admin
          .from('subscriptions')
          .update({ current_period_end: until, status: 'active' })
          .eq('business_id', trial.business_id)
          .eq('plan', 'free')
        if (error) throw error
        reward = 'trial_extension'
        rewardText = `Hemos alargado tu prueba gratis ${REFERRAL_BONUS_DAYS} días más.`
      }
    } catch (err) {
      // Undo the claim so the next webhook delivery retries the reward.
      await admin.from('referrals').update({ status: 'signed_up', rewarded_at: null }).eq('id', referral.id)
      throw err
    }

    await admin.from('referrals').update({ reward }).eq('id', referral.id)

    if (!isEmailConfigured()) return
    const { data: owner } = await admin.auth.admin.getUserById(referral.referrer_owner_id)
    const email = owner.user?.email
    if (!email) return
    await sendEmail(
      email,
      `🎁 Has ganado un mes gratis de Tiqo`,
      trialEmailHtml({
        label: 'Invita y gana',
        title: '¡Has ganado un mes gratis!',
        intro: `${invitedName} se ha unido a Tiqo gracias a tu invitación y ya tiene su plan activo.`,
        lines: [rewardText, 'Sigue compartiendo tu enlace: ganas un mes por cada negocio que se una y empiece a pagar.'],
        ctaUrl: `${appUrl()}/dashboard/invitar`,
        ctaLabel: 'Ver mi enlace',
        footer: `Gracias por recomendar ${LEGAL.brand}.`,
      }),
    )
  } catch (err) {
    console.error('rewardReferrer failed', payingBusinessId, err)
  }
}
