import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { formatPrice } from '@/lib/utils'
import { appointmentEmailHtml, isEmailConfigured, sendEmail } from '@/lib/notifications'
import { sendPushToUsers, isPushConfigured } from '@/lib/push'

interface AptDetails {
  id: string
  business_id: string
  start_time: string
  end_time: string
  price: number
  deposit_amount: number
  deposit_status: string
  notes: string | null
  customers: { name: string; email: string | null; phone: string | null; user_id: string | null } | null
  services: { name: string } | null
  employees: { name: string; user_id: string | null } | null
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
    notify_new_booking: boolean
    notify_employee_new_booking: boolean
  } | null
}

async function loadAppointment(id: string): Promise<AptDetails | null> {
  const { data } = await createServiceClient()
    .from('appointments')
    .select(`id, business_id, start_time, end_time, price, deposit_amount, deposit_status, notes,
      customers(name, email, phone, user_id), services(name), employees(name, user_id),
      businesses(name, slug, email, phone, address, city, timezone, brand_color, cancellation_policy_hours,
        notify_new_booking, notify_employee_new_booking)`)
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

/** Dashboard calendar opened on the appointment's day. */
function calendarPath(a: AptDetails): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: a.businesses?.timezone || 'Europe/Madrid' }).format(new Date(a.start_time))
  return `/dashboard/calendar?fecha=${day}`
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

async function accountEmail(userId: string): Promise<string | null> {
  const { data } = await createServiceClient().auth.admin.getUserById(userId)
  return data.user?.email ?? null
}

/** Where business alerts go: the business contact email, or the owner's login email. */
async function businessInboxes(a: AptDetails): Promise<string[]> {
  const admin = createServiceClient()
  const { data: owners } = await admin
    .from('business_members')
    .select('user_id')
    .eq('business_id', a.business_id)
    .eq('role', 'owner')
  const ownerEmails = await Promise.all((owners ?? []).map((o) => accountEmail(o.user_id)))
  const inboxes = a.businesses?.email ? [a.businesses.email] : ownerEmails
  return [...new Set(inboxes.filter((e): e is string => Boolean(e)).map((e) => e.toLowerCase()))]
}

type StaffPushKind = 'new_booking' | 'modification' | 'cancellation'

/**
 * Push notification to the owners and the booked professional, following the
 * same switches as the emails. Logged per appointment+kind to avoid repeats
 * (a reschedule can legitimately happen twice, so it is keyed by start time).
 */
async function pushToStaff(appointmentId: string, kind: StaffPushKind, oldStart?: string): Promise<void> {
  if (!isPushConfigured()) return
  try {
    const a = await loadAppointment(appointmentId)
    if (!a || !a.businesses) return
    if (kind === 'new_booking' && a.deposit_status === 'pending') return
    const logType = kind === 'modification' ? `push_modification_${a.start_time}` : `push_${kind}`
    if (await alreadySent(a.id, logType)) return

    const biz = a.businesses
    const admin = createServiceClient()
    const userIds: string[] = []
    if (biz.notify_new_booking) {
      const { data: owners } = await admin
        .from('business_members').select('user_id').eq('business_id', a.business_id).eq('role', 'owner')
      userIds.push(...(owners ?? []).map((o) => o.user_id as string))
    }
    if (biz.notify_employee_new_booking && a.employees?.user_id) userIds.push(a.employees.user_id)
    if (userIds.length === 0) return

    const tz = biz.timezone || 'Europe/Madrid'
    const shortWhen = (iso: string) => {
      const t = new Intl.DateTimeFormat('es-ES', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
      return t.charAt(0).toUpperCase() + t.slice(1)
    }
    const customer = a.customers?.name ?? 'Un cliente'
    const what = `${a.services?.name ?? 'Cita'} con ${a.employees?.name ?? 'el equipo'}`
    const payload = kind === 'new_booking'
      ? { title: `Nueva reserva · ${customer}`, body: `${shortWhen(a.start_time)} · ${what}` }
      : kind === 'modification'
        ? { title: `Cita cambiada · ${customer}`, body: `Ahora: ${shortWhen(a.start_time)}${oldStart ? ` (antes ${shortWhen(oldStart)})` : ''} · ${what}` }
        : { title: `Cita cancelada · ${customer}`, body: `${shortWhen(a.start_time)} · ${what}. El hueco vuelve a estar libre.` }

    const sent = await sendPushToUsers(userIds, { ...payload, url: calendarPath(a), tag: `apt-${a.id}` })
    await admin.from('notifications_log').insert({
      business_id: a.business_id,
      appointment_id: a.id,
      type: logType,
      channel: 'push',
      status: sent > 0 ? 'sent' : 'failed',
      sent_at: sent > 0 ? new Date().toISOString() : null,
    })
  } catch (err) {
    console.error('pushToStaff failed', err)
  }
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
      promo: true,
      businessName: biz.name,
      brandColor: biz.brand_color ?? '#18181b',
      greeting: `Hola ${a.customers!.name.split(' ')[0]}, tu cita está confirmada:`,
      when: whenText(a.start_time, biz.timezone || 'Europe/Madrid'),
      details: `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'} · ${formatPrice(a.price)}`,
      address: [biz.address, biz.city].filter(Boolean).join(', ') || null,
      extra: deposit,
      ctaUrl: hasAccount ? `${appUrl()}/mi-cuenta/citas` : `${appUrl()}/negocio/${biz.slug}`,
      ctaLabel: hasAccount ? 'Cambiar o cancelar mi cita' : `Ver ${biz.name}`,
      secondaryUrl: googleCalendarUrl(a),
      secondaryLabel: 'Añadir a Google Calendar',
      footer: policy > 0
        ? `Puedes cambiar la hora o cancelar sin coste hasta ${policy} h antes.${biz.phone ? ` Si necesitas otra cosa, llama al ${biz.phone}.` : ''}`
        : `Si no puedes venir, avisa al negocio con antelación.${biz.phone ? ` Teléfono: ${biz.phone}.` : ''}`,
    })

    const ok = await sendEmail(email, `Cita confirmada en ${biz.name}`, html, biz.email ?? undefined)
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
      promo: true,
      footer: biz.phone ? `Si tienes cualquier duda, llama al ${biz.phone}.` : 'Si tienes cualquier duda, contacta con el negocio.',
    })

    const ok = await sendEmail(email, `Tu cita en ${biz.name} ha sido cancelada`, html, biz.email ?? undefined)
    await log(a, 'cancellation_by_business', email, ok)
    return ok
  } catch (err) {
    console.error('sendCancellationToCustomer failed', err)
    return false
  }
}

/** Tells the business that a customer cancelled online. */
async function cancellationToBusinessEmail(appointmentId: string, refunded: boolean): Promise<void> {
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
      ctaUrl: `${appUrl()}${calendarPath(a)}`,
      ctaLabel: 'Abrir calendario',
      footer: 'El hueco ya vuelve a estar disponible para reservas online.',
    })

    const ok = await sendEmail(email, `Cancelación: ${a.customers?.name ?? 'cliente'} · ${whenText(a.start_time, a.businesses.timezone || 'Europe/Madrid')}`, html)
    await log(a, 'cancellation', email, ok)
  } catch (err) {
    console.error('sendCancellationToBusiness failed', err)
  }
}

/**
 * Tells the business (and the booked professional, if they use the app) that a
 * customer booked online. Skips bookings waiting for the deposit: the Stripe
 * webhook calls this again once it is paid. Safe to call more than once.
 */
async function newBookingEmail(appointmentId: string): Promise<void> {
  if (!isEmailConfigured()) return
  try {
    const a = await loadAppointment(appointmentId)
    if (!a || !a.businesses || a.deposit_status === 'pending') return
    if (await alreadySent(a.id, 'new_booking')) return

    const biz = a.businesses
    const when = whenText(a.start_time, biz.timezone || 'Europe/Madrid')
    const customer = a.customers?.name ?? 'Un cliente'
    const contact = [a.customers?.phone, a.customers?.email].filter(Boolean).join(' · ')
    const extra = [
      contact ? `Contacto: ${contact}` : null,
      a.deposit_status === 'paid' && a.deposit_amount > 0 ? `Ha pagado una señal de ${formatPrice(a.deposit_amount)}.` : null,
      a.notes ? `Nota del cliente: ${a.notes}` : null,
    ].filter(Boolean).join('\n') || null

    const recipients = new Map<string, 'business' | 'employee'>()
    if (biz.notify_new_booking) {
      for (const email of await businessInboxes(a)) recipients.set(email, 'business')
    }
    if (biz.notify_employee_new_booking && a.employees?.user_id) {
      const email = (await accountEmail(a.employees.user_id))?.toLowerCase()
      if (email && !recipients.has(email)) recipients.set(email, 'employee')
    }

    for (const [email, role] of recipients) {
      const html = appointmentEmailHtml({
        label: 'Nueva reserva',
        businessName: biz.name,
        brandColor: '#047857',
        greeting: role === 'employee'
          ? `${customer} ha reservado contigo:`
          : `${customer} ha reservado online:`,
        when,
        details: `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'} · ${formatPrice(a.price)}`,
        address: null,
        extra,
        ctaUrl: `${appUrl()}${calendarPath(a)}`,
        ctaLabel: 'Ver en el calendario',
        footer: role === 'employee'
          ? 'Te avisamos porque tienes acceso a la agenda de este negocio.'
          : 'Puedes desactivar estos avisos en Configuración → Avisos.',
      })
      const ok = await sendEmail(email, `Nueva reserva: ${customer} · ${when}`, html, a.customers?.email ?? undefined)
      await log(a, 'new_booking', email, ok)
    }
  } catch (err) {
    console.error('sendNewBookingToBusiness failed', err)
  }
}

/**
 * Customer moved their appointment online: new confirmation to the customer
 * and a heads-up to the business (and the professional, if they use the app).
 */
async function rescheduleEmails(appointmentId: string, oldStart: string): Promise<void> {
  if (!isEmailConfigured()) return
  try {
    const a = await loadAppointment(appointmentId)
    if (!a || !a.businesses) return
    const biz = a.businesses
    const tz = biz.timezone || 'Europe/Madrid'
    const when = whenText(a.start_time, tz)
    const before = whenText(oldStart, tz)
    const customer = a.customers?.name ?? 'Un cliente'
    const details = `${a.services?.name ?? 'Servicio'} con ${a.employees?.name ?? 'el equipo'}`

    const customerEmail = a.customers?.email
    if (customerEmail) {
      const policy = biz.cancellation_policy_hours
      const html = appointmentEmailHtml({
        label: 'Cita cambiada',
        promo: true,
        businessName: biz.name,
        brandColor: biz.brand_color ?? '#18181b',
        greeting: `Hola ${customer.split(' ')[0]}, hemos cambiado tu cita. Ahora es:`,
        when,
        details,
        address: [biz.address, biz.city].filter(Boolean).join(', ') || null,
        extra: `Antes: ${before}.`,
        ctaUrl: `${appUrl()}/mi-cuenta/citas`,
        ctaLabel: 'Ver mis citas',
        secondaryUrl: googleCalendarUrl(a),
        secondaryLabel: 'Añadir a Google Calendar',
        footer: policy > 0
          ? `Puedes cambiarla o cancelarla sin coste hasta ${policy} h antes.`
          : 'Si no puedes venir, avisa al negocio con antelación.',
      })
      const ok = await sendEmail(customerEmail, `Tu cita en ${biz.name} ha cambiado: ${when}`, html, biz.email ?? undefined)
      await log(a, 'modification', customerEmail, ok)
    }

    const recipients = new Map<string, 'business' | 'employee'>()
    if (biz.notify_new_booking) {
      for (const email of await businessInboxes(a)) recipients.set(email, 'business')
    }
    if (biz.notify_employee_new_booking && a.employees?.user_id) {
      const email = (await accountEmail(a.employees.user_id))?.toLowerCase()
      if (email && !recipients.has(email)) recipients.set(email, 'employee')
    }
    for (const [email, role] of recipients) {
      const html = appointmentEmailHtml({
        label: 'Cita cambiada por el cliente',
        businessName: biz.name,
        brandColor: '#b45309',
        greeting: role === 'employee' ? `${customer} ha movido su cita contigo. Ahora es:` : `${customer} ha movido su cita. Ahora es:`,
        when,
        details,
        address: null,
        extra: `Antes: ${before}. Ese hueco ya vuelve a estar libre.`,
        ctaUrl: `${appUrl()}${calendarPath(a)}`,
        ctaLabel: 'Ver en el calendario',
        footer: 'Puedes desactivar estos avisos en Configuración → Avisos.',
      })
      const ok = await sendEmail(email, `Cita cambiada: ${customer} · ${when}`, html)
      await log(a, 'modification', email, ok)
    }
  } catch (err) {
    console.error('sendRescheduleEmails failed', err)
  }
}

/** Tells the business that a customer cancelled online (email + push). */
export async function sendCancellationToBusiness(appointmentId: string, refunded: boolean): Promise<void> {
  await Promise.all([cancellationToBusinessEmail(appointmentId, refunded), pushToStaff(appointmentId, 'cancellation')])
}

/** New online booking: email + push to the business and the professional. */
export async function sendNewBookingToBusiness(appointmentId: string): Promise<void> {
  await Promise.all([newBookingEmail(appointmentId), pushToStaff(appointmentId, 'new_booking')])
}

/** Customer moved their appointment: emails to everyone + push to staff. */
export async function sendRescheduleEmails(appointmentId: string, oldStart: string): Promise<void> {
  await Promise.all([rescheduleEmails(appointmentId, oldStart), pushToStaff(appointmentId, 'modification', oldStart)])
}
