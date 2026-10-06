'use server'

import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl, getStripe, isStripeConfigured } from '@/lib/stripe'
import { sendBookingConfirmation, sendNewBookingToBusiness } from '@/lib/booking-emails'

export async function sendMyBookingConfirmation(appointmentId: string): Promise<void> {
  const supabase = await createClient()
  // RLS: only returns the row if it belongs to the signed-in customer.
  const { data } = await supabase.from('appointments').select('id').eq('id', appointmentId).maybeSingle()
  if (data) await Promise.all([sendBookingConfirmation(appointmentId), sendNewBookingToBusiness(appointmentId)])
}

interface DepositApt {
  id: string
  business_id: string
  deposit_amount: number
  deposit_status: string
  services: { name: string } | { name: string }[] | null
}

export async function startDepositCheckout(appointmentId: string): Promise<{ url?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' }

  // RLS: customers can only read their own appointments.
  const { data: aptRaw } = await supabase
    .from('appointments')
    .select('id, business_id, deposit_amount, deposit_status, services(name)')
    .eq('id', appointmentId)
    .maybeSingle()

  const apt = aptRaw as unknown as DepositApt | null
  if (!apt || apt.deposit_status !== 'pending' || apt.deposit_amount <= 0) {
    return { error: 'Esta reserva no necesita señal.' }
  }

  const admin = createServiceClient()
  const cancel = () =>
    admin.from('appointments')
      .update({ status: 'cancelled', deposit_status: 'none' })
      .eq('id', apt.id)
      .eq('deposit_status', 'pending')

  const { data: biz } = await admin
    .from('businesses')
    .select('name, slug, stripe_account_id, stripe_charges_enabled')
    .eq('id', apt.business_id)
    .single()

  if (!isStripeConfigured() || !biz?.stripe_account_id || !biz.stripe_charges_enabled) {
    await cancel()
    return { error: 'Este negocio no puede cobrar la señal ahora mismo. Inténtalo más tarde.' }
  }

  const service = Array.isArray(apt.services) ? apt.services[0] : apt.services

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      // Managed Payments (merchant of record) only covers digital goods and
      // does not support Connect destination charges.
      managed_payments: { enabled: false },
      customer_email: user.email ?? undefined,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: apt.deposit_amount,
          product_data: { name: `Señal · ${service?.name ?? 'Reserva'} · ${biz.name}` },
        },
      }],
      payment_intent_data: {
        transfer_data: { destination: biz.stripe_account_id },
        metadata: { appointment_id: apt.id, business_id: apt.business_id },
      },
      metadata: { type: 'deposit', appointment_id: apt.id, business_id: apt.business_id },
      // Stripe's minimum; the slot is held until the session expires.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${appUrl()}/mi-cuenta/citas?deposit=ok`,
      cancel_url: `${appUrl()}/negocio/${biz.slug}?deposit=cancelled`,
    })

    await admin
      .from('appointments')
      .update({ stripe_checkout_session_id: session.id })
      .eq('id', apt.id)

    return session.url ? { url: session.url } : { error: 'No se pudo iniciar el pago.' }
  } catch (err) {
    console.error('Deposit checkout failed', err)
    await cancel()
    return { error: 'No se pudo iniciar el pago. Inténtalo de nuevo.' }
  }
}
