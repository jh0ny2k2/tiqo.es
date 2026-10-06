import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { isValidTwilioSignature, parseReminderReply } from '@/lib/twilio'

describe('respuesta al recordatorio', () => {
  it('botones de WhatsApp', () => {
    expect(parseReminderReply('Confirmo', 'confirm')).toBe('confirm')
    expect(parseReminderReply('Cancelo', 'cancel')).toBe('cancel')
  })

  it('texto libre en SMS o WhatsApp', () => {
    expect(parseReminderReply('1')).toBe('confirm')
    expect(parseReminderReply('Sí!')).toBe('confirm')
    expect(parseReminderReply('si, allí estaré')).toBe('confirm')
    expect(parseReminderReply('2')).toBe('cancel')
    expect(parseReminderReply('No puedo ir')).toBe('cancel')
    expect(parseReminderReply('CANCELAR')).toBe('cancel')
  })

  it('lo que no entiende no cambia nada', () => {
    expect(parseReminderReply('¿A qué hora era?')).toBe('unknown')
    expect(parseReminderReply('')).toBe('unknown')
    expect(parseReminderReply('sin prisa')).toBe('unknown')
  })
})

describe('firma de Twilio', () => {
  const token = 'secreto-de-prueba'
  const url = 'https://tiqo.es/api/twilio/inbound'
  const params = { From: 'whatsapp:+34600111222', Body: 'Confirmo', ButtonPayload: 'confirm' }
  const sign = (u: string, p: Record<string, string>) =>
    createHmac('sha1', token).update(u + Object.keys(p).sort().map((k) => k + p[k]).join('')).digest('base64')

  it('acepta peticiones firmadas por Twilio', () => {
    expect(isValidTwilioSignature(token, url, params, sign(url, params))).toBe(true)
  })

  it('rechaza peticiones sin firma o manipuladas', () => {
    expect(isValidTwilioSignature(token, url, params, null)).toBe(false)
    expect(isValidTwilioSignature(token, url, { ...params, Body: 'Cancelo' }, sign(url, params))).toBe(false)
    expect(isValidTwilioSignature('otro-token', url, params, sign(url, params))).toBe(false)
  })
})
