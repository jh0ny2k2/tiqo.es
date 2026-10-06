'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ACTIVE_BUSINESS_COOKIE, requireOwner } from '@/lib/business'
import { revalidatePath } from 'next/cache'
import { sendBookingConfirmation, sendCancellationToCustomer } from '@/lib/booking-emails'
import { releaseDeposit } from '@/lib/deposits'

export async function cancelAppointmentAsBusiness(appointmentId: string): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'Tu sesión ha caducado.' }

  // RLS: only staff of the appointment's business can update it.
  const { data, error } = await supabase
    .from('appointments')
    .update({ status: 'cancelled' })
    .eq('id', appointmentId)
    .in('status', ['pending', 'confirmed'])
    .select('id, deposit_status, stripe_checkout_session_id')
    .maybeSingle()

  if (error || !data) return { ok: false, message: 'No se pudo cancelar: la cita no existe o ya no está activa.' }

  // The business cancelled, so the customer always gets the full deposit back.
  const { refunded, refundFailed } = await releaseDeposit(data)
  const notified = await sendCancellationToCustomer(data.id, refunded)
  revalidatePath('/dashboard', 'layout')

  const parts = ['Cita cancelada.']
  if (refunded) parts.push('Señal devuelta al cliente.')
  if (refundFailed) parts.push('No se pudo devolver la señal: revísalo en tu panel de Stripe.')
  parts.push(notified ? 'Cliente avisado por email.' : 'No se pudo avisar al cliente por email: avísale tú.')
  return { ok: !refundFailed, message: parts.join(' ') }
}

export async function sendStaffBookingConfirmation(appointmentId: string): Promise<void> {
  const supabase = await createClient()
  // RLS: staff can only read appointments of their own business.
  const { data } = await supabase.from('appointments').select('id').eq('id', appointmentId).maybeSingle()
  if (data) await sendBookingConfirmation(appointmentId)
}

export async function switchBusiness(businessId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: member } = await supabase
    .from('business_members')
    .select('business_id')
    .eq('user_id', user.id)
    .eq('business_id', businessId)
    .in('role', ['owner', 'employee'])
    .maybeSingle()

  if (member) {
    ;(await cookies()).set(ACTIVE_BUSINESS_COOKIE, businessId, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365,
    })
  }
  redirect('/dashboard')
}

const ONBOARDING_FLAGS = ['hours', 'shared', 'dismissed'] as const
export type OnboardingFlag = (typeof ONBOARDING_FLAGS)[number]

/** Marks a manual step of the "Primeros pasos" checklist on the active business. */
export async function markOnboarding(flag: OnboardingFlag): Promise<void> {
  if (!ONBOARDING_FLAGS.includes(flag)) return
  const { businessId } = await requireOwner()
  const supabase = await createClient()
  const { data } = await supabase.from('businesses').select('onboarding').eq('id', businessId).single()
  const current = (data?.onboarding ?? {}) as Record<string, string>
  if (current[flag]) return
  // RLS: only owners can update their business.
  await supabase
    .from('businesses')
    .update({ onboarding: { ...current, [flag]: new Date().toISOString() } })
    .eq('id', businessId)
  revalidatePath('/dashboard')
}
