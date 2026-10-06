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

/**
 * Sends by WhatsApp when a WhatsApp sender is configured, otherwise SMS.
 * WhatsApp only allows free text inside a 24 h conversation, so business-
 * initiated messages pass an approved Content Template (`template`).
 */
export async function sendPhoneMessage(
  rawPhone: string,
  body: string,
  template?: { contentSid: string; variables: Record<string, string> },
): Promise<{ ok: boolean; channel: 'whatsapp' | 'sms' }> {
  const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM
  const channel = whatsappFrom ? 'whatsapp' : 'sms'
  const phone = normalizePhone(rawPhone)
  if (!isPhoneConfigured() || !phone) return { ok: false, channel }

  const sid = process.env.TWILIO_ACCOUNT_SID!
  const params = new URLSearchParams({
    To: whatsappFrom ? `whatsapp:${phone}` : phone,
    From: whatsappFrom ? `whatsapp:${whatsappFrom.replace(/^whatsapp:/, '')}` : process.env.TWILIO_SMS_FROM!,
  })
  if (whatsappFrom && template) {
    params.set('ContentSid', template.contentSid)
    params.set('ContentVariables', JSON.stringify(template.variables))
  } else {
    params.set('Body', body)
  }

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

function promoHtml(medium: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || 'https://tiqo.es').replace(/\/$/, '')
  const url = `${base}/?utm_source=tiqo&utm_medium=${medium}&utm_campaign=crea_tu_pagina`
  return `<tr><td align="center" style="padding:16px 8px 0;font-size:12px;color:#a1a1aa">
      Reservas online con <strong style="color:#71717a">Tiqo</strong> · ¿Tienes un negocio? <a href="${escapeHtml(url)}" style="color:#71717a;text-decoration:underline">Crea tu página gratis</a>
    </td></tr>`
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
  /** Customer-facing emails: small "Crea tu página gratis" line under the card. */
  promo?: boolean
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
        ${d.extra ? `<p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#52525b;white-space:pre-line">${e(d.extra)}</p>` : ''}
        <a href="${e(d.ctaUrl)}" style="display:inline-block;margin-top:24px;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-size:14px;font-weight:600">${e(d.ctaLabel)}</a>
        ${d.secondaryUrl ? `<a href="${e(d.secondaryUrl)}" style="display:inline-block;margin:24px 0 0 8px;color:#18181b;text-decoration:underline;font-size:14px">${e(d.secondaryLabel ?? '')}</a>` : ''}
        <p style="margin:24px 0 0;font-size:12px;color:#a1a1aa">${e(d.footer)}</p>
      </td></tr>
    </table>
    ${d.promo ? `<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">${promoHtml('email')}</table>` : ''}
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
    promo: true,
  })
}

export function reminderPhoneText(d: ReminderData): string {
  return `Hola ${d.customerName}, te recordamos tu cita en ${d.businessName}: ${d.when}, ${d.serviceName} con ${d.employeeName}.${d.address ? ` ${d.address}.` : ''} Responde 1 para confirmar o 2 para cancelar.`
}

/**
 * Variables for the approved WhatsApp reminder template (Twilio Content
 * Template Builder, quick replies "Confirmo" → confirm, "Cancelo" → cancel):
 * "Hola {{1}}, te recordamos tu cita en {{2}}: {{3}}, {{4}}. ¿Vienes?"
 */
export function reminderTemplateVariables(d: ReminderData): Record<string, string> {
  return {
    '1': d.customerName,
    '2': d.businessName,
    '3': d.when,
    '4': `${d.serviceName} con ${d.employeeName}`,
  }
}

export interface ReviewRequestData {
  customerName: string
  businessName: string
  brandColor: string
  serviceName: string
  employeeName: string
  /** /resena/<token>; each star appends ?rating=N. */
  reviewUrl: string
}

export function reviewRequestEmailHtml(d: ReviewRequestData): string {
  const e = escapeHtml
  const labels = ['Mal', 'Regular', 'Bien', 'Muy bien', '¡Genial!']
  const stars = [1, 2, 3, 4, 5].map((n) => `
          <td align="center" style="padding:0 3px">
            <a href="${e(`${d.reviewUrl}?rating=${n}`)}" title="${labels[n - 1]}" style="display:block;text-decoration:none;font-size:34px;line-height:40px;color:#f59e0b">&#9733;</a>
            <span style="font-size:11px;color:#a1a1aa">${n}</span>
          </td>`).join('')
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="background:${e(d.brandColor)};padding:24px 28px;color:#fff">
        <p style="margin:0;font-size:13px;opacity:.7">Tu opinión cuenta</p>
        <p style="margin:6px 0 0;font-size:22px;font-weight:700">${e(d.businessName)}</p>
      </td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0;font-size:20px;font-weight:800;color:#18181b">Hola ${e(d.customerName)}, ¿qué tal fue?</p>
        <p style="margin:8px 0 0;font-size:15px;color:#52525b">${e(d.serviceName)} con ${e(d.employeeName)}. Toca una estrella para valorarlo, solo te llevará unos segundos.</p>
        <table cellpadding="0" cellspacing="0" style="margin:20px auto 0"><tr>${stars}</tr></table>
        <div style="text-align:center">
          <a href="${e(d.reviewUrl)}" style="display:inline-block;margin-top:20px;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;font-size:14px;font-weight:600">Dejar mi opinión</a>
        </div>
        <p style="margin:24px 0 0;font-size:12px;color:#a1a1aa">Tu valoración se publica en la página de ${e(d.businessName)} con tu nombre y la inicial de tu apellido. Este enlace es personal: no lo reenvíes.</p>
      </td></tr>
    </table>
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">${promoHtml('email')}</table>
  </td></tr></table></body></html>`
}

export interface TrialEmailData {
  label: string
  title: string
  intro: string
  /** Up to 3 big numbers ("23 reservas"). */
  stats?: { value: string; label: string }[]
  /** Short paragraphs or bullet-like lines. */
  lines: string[]
  ctaUrl: string
  ctaLabel: string
  footer: string
}

export function trialEmailHtml(d: TrialEmailData): string {
  const e = escapeHtml
  const stats = d.stats?.length
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 4px"><tr>${d.stats.map((s) => `
        <td align="center" style="padding:14px 6px;background:#f4f4f5;border-radius:12px;width:${Math.floor(100 / d.stats!.length)}%">
          <div style="font-size:26px;font-weight:800;color:#18181b">${e(s.value)}</div>
          <div style="font-size:12px;color:#71717a;margin-top:2px">${e(s.label)}</div>
        </td>`).join('<td style="width:8px"></td>')}</tr></table>`
    : ''
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="background:#18181b;padding:24px 28px;color:#fff">
        <p style="margin:0;font-size:13px;opacity:.7">${e(d.label)}</p>
        <p style="margin:6px 0 0;font-size:22px;font-weight:700">${e(d.title)}</p>
      </td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0;font-size:15px;line-height:1.5;color:#18181b">${e(d.intro)}</p>
        ${stats}
        ${d.lines.map((l) => `<p style="margin:14px 0 0;font-size:14px;line-height:1.55;color:#52525b">${e(l)}</p>`).join('')}
        <a href="${e(d.ctaUrl)}" style="display:inline-block;margin-top:24px;background:#f59e0b;color:#18181b;text-decoration:none;padding:13px 22px;border-radius:12px;font-size:15px;font-weight:700">${e(d.ctaLabel)}</a>
        <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#a1a1aa">${e(d.footer)}</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`
}
