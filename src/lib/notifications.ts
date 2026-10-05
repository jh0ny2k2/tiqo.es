import 'server-only'
import { Resend } from 'resend'

let resend: Resend | null = null

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM)
}

export function isPhoneConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    (process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_SMS_FROM)
  )
}

export async function sendEmail(to: string, subject: string, html: string, replyTo?: string): Promise<boolean> {
  if (!isEmailConfigured()) return false
  resend ??= new Resend(process.env.RESEND_API_KEY)
  const { error } = await resend.emails.send({ from: process.env.RESEND_FROM!, to, subject, html, ...(replyTo ? { replyTo } : {}) })
  if (error) console.error('Resend error', error)
  return !error
}

/** Normalizes Spanish-style numbers to E.164 (+34…). */
export function normalizePhone(raw: string): string | null {
  let p = raw.replace(/[\s\-().]/g, '')
  if (p.startsWith('00')) p = '+' + p.slice(2)
  if (!p.startsWith('+')) {
    if (/^\d{9}$/.test(p)) p = '+34' + p
    else return null
  }
  return /^\+\d{8,15}$/.test(p) ? p : null
}

/** Sends by WhatsApp when a WhatsApp sender is configured, otherwise SMS. */
export async function sendPhoneMessage(rawPhone: string, body: string): Promise<{ ok: boolean; channel: 'whatsapp' | 'sms' }> {
  const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM
  const channel = whatsappFrom ? 'whatsapp' : 'sms'
  const phone = normalizePhone(rawPhone)
  if (!isPhoneConfigured() || !phone) return { ok: false, channel }

  const sid = process.env.TWILIO_ACCOUNT_SID!
  const params = new URLSearchParams({
    To: whatsappFrom ? `whatsapp:${phone}` : phone,
    From: whatsappFrom ? `whatsapp:${whatsappFrom.replace(/^whatsapp:/, '')}` : process.env.TWILIO_SMS_FROM!,
    Body: body,
  })

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  })
  if (!res.ok) console.error('Twilio error', res.status, await res.text())
  return { ok: res.ok, channel }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export interface ReminderData {
  customerName: string
  businessName: string
  serviceName: string
  employeeName: string
  when: string
  address: string | null
  bookingUrl: string
  brandColor: string
}

interface AppointmentEmail {
  label: string
  businessName: string
  brandColor: string
  greeting: string
  when: string
  details: string
  address: string | null
  extra?: string | null
  ctaUrl: string
  ctaLabel: string
  secondaryUrl?: string
  secondaryLabel?: string
  footer: string
}

export function appointmentEmailHtml(d: AppointmentEmail): string {
  const e = escapeHtml
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="background:${e(d.brandColor)};padding:24px 28px;color:#fff">
        <p style="margin:0;font-size:13px;opacity:.7">${e(d.label)}</p>
        <p style="margin:6px 0 0;font-size:22px;font-weight:700">${e(d.businessName)}</p>
      </td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0 0 16px;font-size:15px;color:#18181b">${e(d.greeting)}</p>
        <p style="margin:0;font-size:24px;font-weight:800;color:#18181b">${e(d.when)}</p>
        <p style="margin:8px 0 0;font-size:15px;color:#52525b">${e(d.details)}</p>
        ${d.address ? `<p style="margin:8px 0 0;font-size:14px;color:#71717a">${e(d.address)}</p>` : ''}
        ${d.extra ? `<p style="margin:16px 0 0;font-size:14px;color:#52525b">${e(d.extra)}</p>` : ''}
        <a href="${e(d.ctaUrl)}" style="display:inline-block;margin-top:24px;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-size:14px;font-weight:600">${e(d.ctaLabel)}</a>
        ${d.secondaryUrl ? `<a href="${e(d.secondaryUrl)}" style="display:inline-block;margin:24px 0 0 8px;color:#18181b;text-decoration:underline;font-size:14px">${e(d.secondaryLabel ?? '')}</a>` : ''}
        <p style="margin:24px 0 0;font-size:12px;color:#a1a1aa">${e(d.footer)}</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`
}

export function simpleEmailHtml(d: { label: string; title: string; body: string; ctaUrl: string; ctaLabel: string; footer: string }): string {
  const e = escapeHtml
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="background:#18181b;padding:24px 28px;color:#fff">
        <p style="margin:0;font-size:13px;opacity:.7">${e(d.label)}</p>
        <p style="margin:6px 0 0;font-size:22px;font-weight:700">${e(d.title)}</p>
      </td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0;font-size:15px;line-height:1.5;color:#3f3f46;white-space:pre-line">${e(d.body)}</p>
        <a href="${e(d.ctaUrl)}" style="display:inline-block;margin-top:24px;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-size:14px;font-weight:600">${e(d.ctaLabel)}</a>
        <p style="margin:24px 0 0;font-size:12px;color:#a1a1aa">${e(d.footer)}</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`
}

export function reminderEmailHtml(d: ReminderData): string {
  return appointmentEmailHtml({
    label: 'Recordatorio de cita',
    businessName: d.businessName,
    brandColor: d.brandColor,
    greeting: `Hola ${d.customerName}, te esperamos:`,
    when: d.when,
    details: `${d.serviceName} con ${d.employeeName}`,
    address: d.address,
    ctaUrl: d.bookingUrl,
    ctaLabel: 'Ver mis citas',
    footer: 'Si no puedes venir, avisa al negocio con antelación.',
  })
}

export function reminderPhoneText(d: ReminderData): string {
  return `Hola ${d.customerName}, te recordamos tu cita en ${d.businessName}: ${d.when}, ${d.serviceName} con ${d.employeeName}.${d.address ? ` ${d.address}.` : ''} Si no puedes venir, avísanos.`
}
