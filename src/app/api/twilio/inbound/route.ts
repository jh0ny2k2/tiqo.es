import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { normalizePhone } from '@/lib/notifications'
import { releaseDeposit } from '@/lib/deposits'
import { sendCancellationToBusiness } from '@/lib/booking-emails'
import { isValidTwilioSignature, parseReminderReply, twimlMessage } from '@/lib/twilio'

const HOUR_MS = 3_600_000

interface Apt {
  id: string
  start_time: string
  status: string
  deposit_status: string
  stripe_checkout_session_id: string | null
  customer_confirmed_at: string | null
  customers: { phone: string | null } | null
  businesses: { name: string; slug: string; phone: string | null; timezone: string; cancellation_policy_hours: number } | null
}

/**
 * Twilio "A message comes in" webhook (WhatsApp and SMS): the customer
 * answers the reminder with the Confirmo / Cancelo buttons or with 1 / 2.
 * Configure in Twilio: POST https://tiqo.es/api/twilio/inbound
 */
export async function POST(request: Request) {
  const token = process.env.TWILIO_AUTH_TOKEN
  if (!token) return new Response('Not configured', { status: 503 })

  const form = await request.formData()
  const params: Record<string, string> = {}
  for (const [k, v] of form.entries()) params[k] = String(v)

  // Twilio signs the public URL it called, not our internal one.
  const url = `${appUrl()}/api/twilio/inbound`
  if (!isValidTwilioSignature(token, url, params, request.headers.get('x-twilio-signature'))) {
    return new Response('Invalid signature', { status: 403 })
  }

  const from = normalizePhone((params.From ?? '').replace(/^whatsapp:/, ''))
  const reply = parseReminderReply(params.Body, params.ButtonPayload)
  if (!from) return twimlMessage('No hemos podido identificar tu número.')

  // The nearest upcoming appointment whose reminder went to this phone.
  const admin = createServiceClient()
  const now = Date.now()
  const { data } = await admin
    .from('appointments')
    .select(`id, start_time, status, deposit_status, stripe_checkout_session_id, customer_confirmed_at,
      customers(phone), businesses(name, slug, phone, timezone, cancellation_policy_hours)`)
    .not('reminder_phone_sent_at', 'is', null)
    .in('status', ['pending', 'confirmed'])
    .gt('start_time', new Date(now).toISOString())
    .lt('start_time', new Date(now + 72 * HOUR_MS).toISOString())
    .order('start_time')
    .limit(200)
  const apt = ((data ?? []) as unknown as Apt[]).find((a) => a.customers?.phone && normalizePhone(a.customers.phone) === from)
  if (!apt || !apt.businesses) {
    return twimlMessage('No encontramos ninguna cita próxima con este número. Si necesitas algo, contacta con el negocio.')
  }

  const biz = apt.businesses
  const when = new Intl.DateTimeFormat('es-ES', {
    timeZone: biz.timezone || 'Europe/Madrid', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  }).format(new Date(apt.start_time))
  const call = biz.phone ? ` Llama al ${biz.phone}.` : ''

  if (reply === 'confirm') {
    if (!apt.customer_confirmed_at) {
      await admin.from('appointments').update({ customer_confirmed_at: new Date().toISOString() }).eq('id', apt.id)
    }
    return twimlMessage(`¡Perfecto! Te esperamos el ${when} en ${biz.name}.`)
  }

  if (reply === 'cancel') {
    const policy = biz.cancellation_policy_hours ?? 0
    if (new Date(apt.start_time).getTime() - policy * HOUR_MS < now) {
      return twimlMessage(`Ya no se puede cancelar por aquí (menos de ${policy} h para tu cita).${call || ' Contacta con el negocio.'}`)
    }
    const { data: cancelled } = await admin
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', apt.id)
      .in('status', ['pending', 'confirmed'])
      .select('id')
    if (!cancelled?.length) return twimlMessage('Esta cita ya no está activa.')
    const { refunded } = await releaseDeposit(apt)
    await sendCancellationToBusiness(apt.id, refunded)
    return twimlMessage(
      `Hecho, hemos cancelado tu cita del ${when} en ${biz.name}.${refunded ? ' Te devolveremos la señal en 5-10 días.' : ''} ` +
      `Si quieres otra hora: ${appUrl()}/negocio/${biz.slug}`,
    )
  }

  return twimlMessage(`Para tu cita del ${when} en ${biz.name}: responde 1 para confirmar o 2 para cancelar.${call}`)
}
