import { createServiceClient } from '@/lib/supabase/admin'
import { hasFeature, type EffectivePlan } from '@/lib/plans'
import { appUrl } from '@/lib/stripe'
import { sendTrialEmails } from '@/lib/trial-emails'
import { sendWeeklyReports } from '@/lib/weekly-report'
import {
  isEmailConfigured, isPhoneConfigured, reminderEmailHtml, reminderPhoneText, reminderTemplateVariables, reviewRequestEmailHtml,
  sendEmail, sendPhoneMessage, type ReminderData,
} from '@/lib/notifications'

const HOUR_MS = 3_600_000

interface Row {
  id: string
  business_id: string
  start_time: string
  status: string
  deposit_status: string
  reminder_email_sent_at: string | null
  reminder_phone_sent_at: string | null
  customers: { name: string; email: string | null; phone: string | null } | null
  services: { name: string } | null
  employees: { name: string } | null
  businesses: { name: string; email: string | null; address: string | null; city: string | null; timezone: string; brand_color: string | null } | null
}

// Runs hourly (see vercel.json). Sends one reminder per channel for
// appointments starting between 1h and 24h from now.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  const admin = createServiceClient()
  const now = Date.now()

  // Release slots held by deposit bookings that never reached Stripe Checkout
  // (checkout.session.expired handles the ones that did).
  await admin
    .from('appointments')
    .update({ status: 'cancelled', deposit_status: 'none' })
    .eq('deposit_status', 'pending')
    .is('stripe_checkout_session_id', null)
    .lt('created_at', new Date(now - HOUR_MS).toISOString())

  const { data, error } = await admin
    .from('appointments')
    .select(`id, business_id, start_time, status, deposit_status, reminder_email_sent_at, reminder_phone_sent_at,
      customers(name, email, phone), services(name), employees(name),
      businesses(name, email, address, city, timezone, brand_color)`)
    .in('status', ['pending', 'confirmed'])
    .gt('start_time', new Date(now + HOUR_MS).toISOString())
    .lte('start_time', new Date(now + 24 * HOUR_MS).toISOString())
    .or('reminder_email_sent_at.is.null,reminder_phone_sent_at.is.null')
    .limit(500)

  if (error) {
    console.error('Reminder query failed', error)
    return Response.json({ error: error.message }, { status: 500 })
  }

  const rows = (data ?? []) as unknown as Row[]
  const plans = new Map<string, EffectivePlan>()
  for (const id of new Set(rows.map((r) => r.business_id))) {
    const { data: plan } = await admin.rpc('business_effective_plan', { bid: id })
    plans.set(id, (plan as EffectivePlan) ?? 'expired')
  }

  const emailReady = isEmailConfigured()
  const phoneReady = isPhoneConfigured()
  let emails = 0
  let messages = 0

  for (const r of rows) {
    // Unpaid deposit bookings are not real appointments yet.
    if (r.deposit_status === 'pending' || !r.customers || !r.businesses) continue
    const plan = plans.get(r.business_id) ?? 'expired'
    const biz = r.businesses

    const when = new Intl.DateTimeFormat('es-ES', {
      timeZone: biz.timezone || 'Europe/Madrid',
      weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
    }).format(new Date(r.start_time))

    const reminder: ReminderData = {
      customerName: r.customers.name.split(' ')[0],
      businessName: biz.name,
      serviceName: r.services?.name ?? 'Tu servicio',
      employeeName: r.employees?.name ?? 'el equipo',
      when: when.charAt(0).toUpperCase() + when.slice(1),
      address: [biz.address, biz.city].filter(Boolean).join(', ') || null,
      bookingUrl: `${appUrl()}/mi-cuenta/citas`,
      brandColor: biz.brand_color ?? '#18181b',
    }

    if (emailReady && !r.reminder_email_sent_at && r.customers.email && hasFeature(plan, 'email_reminders')) {
      const ok = await sendEmail(r.customers.email, `Recordatorio: tu cita en ${biz.name}`, reminderEmailHtml(reminder), biz.email ?? undefined)
      await admin.from('notifications_log').insert({
        business_id: r.business_id, appointment_id: r.id, recipient_email: r.customers.email,
        type: 'reminder', channel: 'email', status: ok ? 'sent' : 'failed', sent_at: ok ? new Date().toISOString() : null,
      })
      if (ok) {
        await admin.from('appointments').update({ reminder_email_sent_at: new Date().toISOString() }).eq('id', r.id)
        emails++
      }
    }

    if (phoneReady && !r.reminder_phone_sent_at && r.customers.phone && hasFeature(plan, 'whatsapp_reminders')) {
      const contentSid = process.env.TWILIO_WA_REMINDER_CONTENT_SID
      const { ok, channel } = await sendPhoneMessage(
        r.customers.phone,
        reminderPhoneText(reminder),
        contentSid ? { contentSid, variables: reminderTemplateVariables(reminder) } : undefined,
      )
      await admin.from('notifications_log').insert({
        business_id: r.business_id, appointment_id: r.id, recipient_phone: r.customers.phone,
        type: 'reminder', channel, status: ok ? 'sent' : 'failed', sent_at: ok ? new Date().toISOString() : null,
      })
      if (ok) {
        await admin.from('appointments').update({ reminder_phone_sent_at: new Date().toISOString() }).eq('id', r.id)
        messages++
      }
    }
  }

  const reviews = emailReady ? await sendReviewRequests(now) : 0
  const trial = await sendTrialEmails(now)
  const weekly = await sendWeeklyReports(now)

  return Response.json({ checked: rows.length, emails, messages, reviews, trial, weekly })
}

interface ReviewRow {
  id: string
  business_id: string
  customers: { name: string; email: string | null } | null
  services: { name: string } | null
  employees: { name: string } | null
  businesses: { name: string; email: string | null; brand_color: string | null; ask_for_reviews: boolean } | null
  reviews: { id: string }[] | { id: string } | null
}

// "¿Qué tal fue?" email, ~2h after the appointment ends. Appointments older
// than 3 days are skipped so a late deploy doesn't email old customers.
async function sendReviewRequests(now: number): Promise<number> {
  const admin = createServiceClient()
  const { data, error } = await admin
    .from('appointments')
    .select(`id, business_id,
      customers(name, email), services(name), employees(name),
      businesses(name, email, brand_color, ask_for_reviews), reviews(id)`)
    .in('status', ['confirmed', 'completed'])
    .neq('deposit_status', 'pending')
    .is('review_request_sent_at', null)
    .lte('end_time', new Date(now - 2 * HOUR_MS).toISOString())
    .gt('end_time', new Date(now - 72 * HOUR_MS).toISOString())
    .limit(300)

  if (error) {
    console.error('Review request query failed', error)
    return 0
  }

  let sent = 0
  const plans = new Map<string, EffectivePlan>()
  for (const r of (data ?? []) as unknown as ReviewRow[]) {
    const markDone = () =>
      admin.from('appointments').update({ review_request_sent_at: new Date().toISOString() }).eq('id', r.id)

    const alreadyReviewed = Array.isArray(r.reviews) ? r.reviews.length > 0 : Boolean(r.reviews)
    if (!r.customers?.email || !r.businesses?.ask_for_reviews || alreadyReviewed) {
      await markDone()
      continue
    }
    if (!plans.has(r.business_id)) {
      const { data: plan } = await admin.rpc('business_effective_plan', { bid: r.business_id })
      plans.set(r.business_id, (plan as EffectivePlan) ?? 'expired')
    }
    if (plans.get(r.business_id) === 'expired') {
      await markDone()
      continue
    }

    const { data: token } = await admin.rpc('get_or_create_review_token', { p_appointment_id: r.id })
    if (!token) continue

    const ok = await sendEmail(
      r.customers.email,
      `¿Qué tal en ${r.businesses.name}?`,
      reviewRequestEmailHtml({
        customerName: r.customers.name.split(' ')[0],
        businessName: r.businesses.name,
        brandColor: r.businesses.brand_color ?? '#18181b',
        serviceName: r.services?.name ?? 'Tu cita',
        employeeName: r.employees?.name ?? 'el equipo',
        reviewUrl: `${appUrl()}/resena/${token}`,
      }),
      r.businesses.email ?? undefined,
    )
    await admin.from('notifications_log').insert({
      business_id: r.business_id, appointment_id: r.id, recipient_email: r.customers.email,
      type: 'review_request', channel: 'email', status: ok ? 'sent' : 'failed', sent_at: ok ? new Date().toISOString() : null,
    })
    if (ok) {
      await markDone()
      sent++
    }
  }
  return sent
}
