'use server'

import { revalidatePath } from 'next/cache'
import { requireOwner } from '@/lib/business'
import { getBillingSubscription } from '@/lib/billing'
import { createServiceClient } from '@/lib/supabase/admin'
import { getStripe, isStripeConfigured } from '@/lib/stripe'
import { LEGAL } from '@/lib/legal'
import { formatDate } from '@/lib/utils'
import { isEmailConfigured, sendEmail, simpleEmailHtml } from '@/lib/notifications'
import { isCancelReason, retentionOfferFor, CANCEL_REASONS, type CancelReason, type RetentionOffer } from '@/lib/retention'

const RETENTION_COUPON = 'tiqo_retencion_50_3m'
const DAY_S = 86_400

interface Result { ok: boolean; message: string }

async function context() {
  const ctx = await requireOwner()
  const billing = await getBillingSubscription(ctx)
  if (!isStripeConfigured() || !billing?.stripe_subscription_id) return null
  return { ctx, billing, subscriptionId: billing.stripe_subscription_id }
}

async function usedOffers(ownerId: string): Promise<Set<RetentionOffer>> {
  const { data } = await createServiceClient()
    .from('cancellation_feedback')
    .select('offer')
    .eq('owner_id', ownerId)
    .eq('outcome', 'accepted_offer')
  return new Set(((data ?? []) as { offer: RetentionOffer | null }[]).map((r) => r.offer).filter((o): o is RetentionOffer => Boolean(o)))
}

/** The offer to show for this reason, already excluding the ones used before. */
export async function getRetentionOffer(reason: string): Promise<RetentionOffer | null> {
  if (!isCancelReason(reason)) return null
  const ctx = await requireOwner()
  return retentionOfferFor(reason, await usedOffers(ctx.user.id))
}

async function notifyTiqo(subject: string, body: string, replyTo?: string) {
  if (!isEmailConfigured()) return
  await sendEmail(LEGAL.email, subject, simpleEmailHtml({
    label: 'Bajas y retención', title: subject, body,
    ctaUrl: 'https://tiqo.es/admin', ctaLabel: 'Abrir panel', footer: 'Aviso automático de Tiqo.',
  }), replyTo)
}

async function record(ownerId: string, businessId: string, reason: CancelReason, comment: string, offer: RetentionOffer | null, outcome: 'accepted_offer' | 'cancelled') {
  const { error } = await createServiceClient().from('cancellation_feedback').insert({
    business_id: businessId, owner_id: ownerId, reason, comment: comment.trim().slice(0, 2000) || null, offer, outcome,
  })
  if (error) console.error('cancellation_feedback insert failed', error)
}

const reasonLabel = (r: CancelReason) => CANCEL_REASONS.find((x) => x.id === r)?.label ?? r

export async function acceptRetentionOffer(reason: string, comment: string): Promise<Result> {
  if (!isCancelReason(reason)) return { ok: false, message: 'Elige un motivo.' }
  const c = await context()
  if (!c) return { ok: false, message: 'No encontramos tu suscripción.' }
  const offer = retentionOfferFor(reason, await usedOffers(c.ctx.user.id))
  if (!offer) return { ok: false, message: 'Esta oferta ya no está disponible.' }

  const stripe = getStripe()
  try {
    if (offer === 'discount_50_3m') {
      // Created on first use, so it exists in both test and live mode.
      try {
        await stripe.coupons.retrieve(RETENTION_COUPON)
      } catch {
        await stripe.coupons.create({ id: RETENTION_COUPON, percent_off: 50, duration: 'repeating', duration_in_months: 3, name: 'Descuento por quedarte (50 % · 3 meses)' })
      }
      await stripe.subscriptions.update(c.subscriptionId, { discounts: [{ coupon: RETENTION_COUPON }], cancel_at_period_end: false })
    } else if (offer === 'pause_1m') {
      await stripe.subscriptions.update(c.subscriptionId, {
        pause_collection: { behavior: 'void', resumes_at: Math.floor(Date.now() / 1000) + 30 * DAY_S },
        cancel_at_period_end: false,
      })
    }
  } catch (err) {
    console.error('Retention offer failed', err)
    return { ok: false, message: 'No pudimos aplicar la oferta. Escríbenos y lo hacemos a mano.' }
  }

  await record(c.ctx.user.id, c.ctx.businessId, reason, comment, offer, 'accepted_offer')
  const who = `${c.ctx.business.name} (${c.ctx.user.email ?? 'sin email'})`
  if (offer === 'setup_help') {
    await notifyTiqo(`Ayuda pedida: ${c.ctx.business.name}`, `${who} iba a darse de baja ("${reasonLabel(reason)}") y ha pedido ayuda para configurarlo.\n\n${comment.trim() || 'Sin comentario.'}\n\nResponde a este email para escribirle.`, c.ctx.user.email ?? undefined)
  } else {
    await notifyTiqo(`Retenido: ${c.ctx.business.name}`, `${who} ha aceptado ${offer === 'discount_50_3m' ? 'el 50 % durante 3 meses' : 'pausar el pago 1 mes'} en vez de darse de baja ("${reasonLabel(reason)}").\n\n${comment.trim() || 'Sin comentario.'}`)
  }

  revalidatePath('/dashboard/billing')
  return {
    ok: true,
    message: offer === 'discount_50_3m'
      ? '¡Hecho! Tus próximas 3 facturas tendrán un 50 % de descuento.'
      : offer === 'pause_1m'
        ? 'Hecho. No te cobraremos el próximo mes y lo tienes todo igual.'
        : '¡Gracias! Te escribiremos en menos de 24 h para ayudarte a dejarlo listo.',
  }
}

export async function confirmCancellation(reason: string, comment: string): Promise<Result> {
  if (!isCancelReason(reason)) return { ok: false, message: 'Elige un motivo.' }
  const c = await context()
  if (!c) return { ok: false, message: 'No encontramos tu suscripción.' }

  let endsAt: string
  try {
    const sub = await getStripe().subscriptions.update(c.subscriptionId, { cancel_at_period_end: true })
    const end = sub.cancel_at ?? sub.items.data[0]?.current_period_end
    endsAt = new Date((end ?? Date.now() / 1000) * 1000).toISOString()
    await createServiceClient().from('subscriptions').update({ cancel_at: endsAt }).eq('stripe_subscription_id', c.subscriptionId)
  } catch (err) {
    console.error('Cancel failed', err)
    return { ok: false, message: 'No pudimos cancelar. Inténtalo desde “Gestionar suscripción y facturas”.' }
  }

  await record(c.ctx.user.id, c.ctx.businessId, reason, comment, null, 'cancelled')
  await notifyTiqo(
    `Baja: ${c.ctx.business.name}`,
    `${c.ctx.business.name} (${c.ctx.user.email ?? 'sin email'}) ha cancelado.\nMotivo: ${reasonLabel(reason)}\n\n${comment.trim() || 'Sin comentario.'}\n\nSigue activo hasta el ${formatDate(endsAt, "d 'de' MMMM")}. Responde a este email para escribirle.`,
    c.ctx.user.email ?? undefined,
  )
  revalidatePath('/dashboard/billing')
  return { ok: true, message: `Suscripción cancelada. Tu plan sigue activo hasta el ${formatDate(endsAt, "d 'de' MMMM")}.` }
}

/** Undo a scheduled cancellation. */
export async function resumeSubscription(): Promise<Result> {
  const c = await context()
  if (!c) return { ok: false, message: 'No encontramos tu suscripción.' }
  try {
    await getStripe().subscriptions.update(c.subscriptionId, { cancel_at_period_end: false })
    await createServiceClient().from('subscriptions').update({ cancel_at: null }).eq('stripe_subscription_id', c.subscriptionId)
  } catch (err) {
    console.error('Resume failed', err)
    return { ok: false, message: 'No pudimos reactivarla. Inténtalo de nuevo.' }
  }
  revalidatePath('/dashboard/billing')
  return { ok: true, message: '¡Bienvenido de vuelta! Tu suscripción seguirá renovándose.' }
}
