'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { releaseDeposit } from '@/lib/deposits'
import { sendCancellationToBusiness, sendRescheduleEmails } from '@/lib/booking-emails'

interface CancelledApt {
  id: string
  deposit_status: string
  stripe_checkout_session_id: string | null
}

export async function cancelMyAppointment(appointmentId: string): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' }

  // The RPC checks ownership, status and the business cancellation policy.
  const { data, error } = await supabase.rpc('cancel_appointment_by_customer', { p_appointment_id: appointmentId })
  if (error) {
    const msg = error.message.replace(/^(TOO_LATE|INVALID_STATUS|NOT_FOUND):\s*/, '')
    return { ok: false, message: msg || 'No se pudo cancelar la cita.' }
  }

  const apt = data as CancelledApt
  const { refunded, refundFailed } = await releaseDeposit(apt)

  await sendCancellationToBusiness(apt.id, refunded)
  revalidatePath('/mi-cuenta/citas')

  if (refundFailed) {
    return { ok: true, message: 'Cita cancelada. No pudimos devolver la señal automáticamente: contacta con el negocio.' }
  }
  return {
    ok: true,
    message: refunded ? 'Cita cancelada. Te devolveremos la señal en 5-10 días hábiles.' : 'Cita cancelada.',
  }
}

export async function submitMyReview(appointmentId: string, rating: number, comment: string): Promise<string | null> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('submit_my_review', {
    p_appointment_id: appointmentId,
    p_rating: Math.round(rating),
    p_comment: comment.slice(0, 1000),
  })
  if (error) {
    return error.message.replace(/^(INVALID|NOT_FOUND|ALREADY_REVIEWED):\s*/, '') || 'No se pudo guardar. Inténtalo de nuevo.'
  }
  const { data } = await supabase
    .from('appointments')
    .select('businesses(slug)')
    .eq('id', appointmentId)
    .maybeSingle<{ businesses: { slug: string } | null }>()
  if (data?.businesses?.slug) revalidatePath(`/negocio/${data.businesses.slug}`)
  revalidatePath('/mi-cuenta/citas')
  return null
}

export async function rescheduleMyAppointment(appointmentId: string, newStart: string): Promise<{ ok: boolean; message: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, message: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' }

  // RLS: only the customer's own appointment.
  const { data: before } = await supabase.from('appointments').select('start_time').eq('id', appointmentId).maybeSingle()
  if (!before) return { ok: false, message: 'Cita no encontrada.' }

  // The RPC checks ownership, policy, the 2-change limit and availability.
  const { error } = await supabase.rpc('reschedule_appointment_by_customer', {
    p_appointment_id: appointmentId,
    p_new_start: newStart,
  })
  if (error) {
    const msg = error.message.replace(/^(TOO_LATE|INVALID_STATUS|NOT_FOUND|LIMIT|SLOT_TAKEN|BUSINESS_INACTIVE):\s*/, '')
    return { ok: false, message: msg || 'No se pudo cambiar la cita.' }
  }

  await sendRescheduleEmails(appointmentId, before.start_time)
  revalidatePath('/mi-cuenta/citas')
  return { ok: true, message: 'Cita cambiada.' }
}
