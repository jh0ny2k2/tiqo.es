'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { releaseDeposit } from '@/lib/deposits'
import { sendCancellationToBusiness } from '@/lib/booking-emails'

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
