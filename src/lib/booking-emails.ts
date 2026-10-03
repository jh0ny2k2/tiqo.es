import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { formatPrice } from '@/lib/utils'
import { appointmentEmailHtml, isEmailConfigured, sendEmail } from '@/lib/notifications'

interface AptDetails {
  id: string
  business_id: string
  start_time: string
  end_time: string
  price: number
  deposit_amount: number
  deposit_status: string
  customers: { name: string; email: string | null; user_id: string | null } | null
  services: { name: string } | null
  employees: { name: string } | null
  businesses: {
    name: string
    slug: string
    email: string | null
    phone: string | null
    address: string | null
    city: string | null
    timezone: string
    brand_color: string | null
    cancellation_policy_hours: number
  } | null
}

async function loadAppointment(id: string): Promise<AptDetails | null> {
  const { data } = await createServiceClient()
    .from('appointments')
    .select(`id, business_id, start_time, end_time, price, deposit_amount, deposit_status,
      customers(name, email, user_id), services(name), employees(name),
      businesses(name, slug, email, phone, address, city, timezone, brand_color, cancellation_policy_hours)`)
    .eq('id', id)
    .maybeSingle()
  return data as unknown as AptDetails | null
}

function whenText(iso: string, timeZone: string): string {
  const s = new Intl.DateTimeFormat('es-ES', {
    timeZone, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function googleCalendarUrl(a: AptDetails): string {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const biz = a.businesses!
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${a.services?.name ?? 'Cita'} · ${biz.name}`,
    dates: `${fmt(a.start_time)}/${fmt(a.end_time)}`,
    details: `Con ${a.employees?.name ?? 'el equipo'}. Reservado con Tiqo.`,
    location: [biz.address, biz.city].filter(Boolean).join(', '),
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

async function alreadySent(appointmentId: string, type: string): Promise<boolean> {
  const { count } = await createServiceClient()
    .from('notifications_log')
    .select('id', { count: 'exact', head: true })
    .eq('appointment_id', appointmentId)
    .eq('type', type)
    .eq('status', 'sent')
  return (count ?? 0) > 0
}

async function log(a: AptDetails, type: string, email: string, ok: boolean) {
  await createServiceClient().from('notifications_log').insert({
    business_id: a.business_id,
    appointment_id: a.id,
    recipient_email: email,
    type,
    channel: 'email',
    status: ok ? 'sent' : 'failed',
    sent_at: ok ? new Date().toISOString() : null,
  })
}

/** Confirmation to the customer. Safe to call more than once. */
export async function sendBookingConfirmation(appointmentId: string): Promise<void> {
  if (!isEmailConfigured()) return
  try {
    const a = await loadAppointment(appointmentId)
    const email = a?.customers?.email
    if (!a || !email || !a.businesses || a.deposit_status === 'pending') return
    if (await alreadySent(a.id, 'confirmation')) return

    const biz = a.businesses
    const hasAccount = Boolean(a.customers?.user_id)
    const policy = biz.cancellation_policy_hours
    const deposit = a.deposit_status === 'paid' && a.deposit_amount > 0
      ? `Has pagado una señal de ${formatPrice(a.deposit_amount)}. El resto (${formatPrice(a.price - a.deposit_amount)}) se paga en el local.`
      : null

    const html = appointmentEmailHtml({
      label: 'Reserva confirmada',
      businessName: biz.name,
      brandColor: biz.brand_color ?? '#18181b',
      greeting: `Hola ${a.customers!.name.split(' ')[0]}, tu cita está confirmada:`,
      when: whenText(a.start_time, biz.timezone || 'Europe/Madrid'),
      details: `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'} · ${formatPrice(a.price)}`,
      address: [biz.address, biz.city].filter(Boolean).join(', ') || null,
      extra: deposit,
      ctaUrl: hasAccount ? `${appUrl()}/mi-cuenta/citas` : `${appUrl()}/negocio/${biz.slug}`,
      ctaLabel: hasAccount ? 'Ver o cancelar mi cita' : `Ver ${biz.name}`,
      secondaryUrl: googleCalendarUrl(a),
      secondaryLabel: 'Añadir a Google Calendar',
      footer: policy > 0
        ? `Puedes cancelar sin coste hasta ${policy} h antes.${biz.phone ? ` Para cualquier cambio llama al ${biz.phone}.` : ''}`
        : `Si no puedes venir, avisa al negocio con antelación.${biz.phone ? ` Teléfono: ${biz.phone}.` : ''}`,
    })

    const ok = await sendEmail(email, `Cita confirmada en ${biz.name}`, html)
    await log(a, 'confirmation', email, ok)
  } catch (err) {
    console.error('sendBookingConfirmation failed', err)
  }
}

/** Tells the customer that the business cancelled their appointment. */
export async function sendCancellationToCustomer(appointmentId: string, refunded: boolean): Promise<boolean> {
  if (!isEmailConfigured()) return false
  try {
    const a = await loadAppointment(appointmentId)
    const email = a?.customers?.email
    if (!a || !email || !a.businesses) return false
    if (await alreadySent(a.id, 'cancellation_by_business')) return true

    const biz = a.businesses
    const html = appointmentEmailHtml({
      label: 'Cita cancelada',
      businessName: biz.name,
      brandColor: biz.brand_color ?? '#18181b',
      greeting: `Hola ${a.customers!.name.split(' ')[0]}, sentimos avisarte de que ${biz.name} ha cancelado tu cita:`,
      when: whenText(a.start_time, biz.timezone || 'Europe/Madrid'),
      details: `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'}`,
      address: null,
      extra: refunded
        ? `Te hemos devuelto la señal de ${formatPrice(a.deposit_amount)}. Según tu banco, puede tardar de 5 a 10 días hábiles en aparecer.`
        : null,
      ctaUrl: `${appUrl()}/negocio/${biz.slug}`,
      ctaLabel: 'Reservar otra hora',
      footer: biz.phone ? `Si tienes cualquier duda, llama al ${biz.phone}.` : 'Si tienes cualquier duda, contacta con el negocio.',
    })

    const ok = await sendEmail(email, `Tu cita en ${biz.name} ha sido cancelada`, html)
    await log(a, 'cancellation_by_business', email, ok)
    return ok
  } catch (err) {
    console.error('sendCancellationToCustomer failed', err)
    return false
  }
}

/** Tells the business that a customer cancelled online. */
export async function sendCancellationToBusiness(appointmentId: string, refunded: boolean): Promise<void> {
  if (!isEmailConfigured()) return
  try {
    const a = await loadAppointment(appointmentId)
    const email = a?.businesses?.email
    if (!a || !email || !a.businesses) return
    if (await alreadySent(a.id, 'cancellation')) return

    const html = appointmentEmailHtml({
      label: 'Cita cancelada por el cliente',
      businessName: a.businesses.name,
      brandColor: '#b91c1c',
      greeting: `${a.customers?.name ?? 'Un cliente'} ha cancelado su cita:`,
      when: whenText(a.start_time, a.businesses.timezone || 'Europe/Madrid'),
      details: `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'}`,
      address: null,
      extra: refunded ? `Se ha devuelto la señal de ${formatPrice(a.deposit_amount)} al cliente.` : null,
      ctaUrl: `${appUrl()}/dashboard/calendar`,
      ctaLabel: 'Abrir calendario',
      footer: 'El hueco ya vuelve a estar disponible para reservas online.',
    })

    const ok = await sendEmail(email, `Cancelación: ${a.customers?.name ?? 'cliente'} · ${whenText(a.start_time, a.businesses.timezone || 'Europe/Madrid')}`, html)
    await log(a, 'cancellation', email, ok)
  } catch (err) {
    console.error('sendCancellationToBusiness failed', err)
  }
}
