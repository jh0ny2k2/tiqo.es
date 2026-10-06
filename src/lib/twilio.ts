import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Twilio signs every webhook: base64(HMAC-SHA1(authToken, url + sorted
 * key/value pairs)). Rejecting unsigned requests stops anyone from
 * confirming or cancelling appointments by posting to our endpoint.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export function isValidTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  signature: string | null,
): boolean {
  if (!signature) return false
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('')
  const expected = createHmac('sha1', authToken).update(data, 'utf8').digest('base64')
  const a = Buffer.from(expected)
  const b = Buffer.from(signature)
  return a.length === b.length && timingSafeEqual(a, b)
}

export type ReminderReply = 'confirm' | 'cancel' | 'unknown'

/** Quick-reply button payloads, or free text like "1", "sí", "cancelo". */
export function parseReminderReply(body: string | null | undefined, buttonPayload?: string | null): ReminderReply {
  const payload = (buttonPayload ?? '').trim().toLowerCase()
  if (payload === 'confirm') return 'confirm'
  if (payload === 'cancel') return 'cancel'

  const text = (body ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, '')
  if (/^(1|si|confirmo|confirmar|confirmado|ok|vale|alli estare|perfecto)\b/.test(text)) return 'confirm'
  if (/^(2|no|cancelo|cancelar|cancela|anular|anulo|no puedo)\b/.test(text)) return 'cancel'
  return 'unknown'
}

/** TwiML reply (Twilio sends it back to the customer). */
export function twimlMessage(text: string): Response {
  const esc = text.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!)
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${esc}</Message></Response>`, {
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}
