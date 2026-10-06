import { describe, expect, it } from 'vitest'
import { dueTrialStage, type TrialStage } from '@/lib/trial-stage'

const NOW = Date.parse('2026-10-06T10:00:00Z')
const DAY = 86_400_000
const at = (days: number) => new Date(NOW + days * DAY).toISOString()
const none = new Set<TrialStage>()

describe('emails del fin de la prueba', () => {
  it('a mitad de prueba no se envía nada', () => {
    expect(dueTrialStage(at(15), 'free', none, NOW)).toBeNull()
  })

  it('quedan 5 días → "te quedan 5 días"', () => {
    expect(dueTrialStage(at(4.9), 'free', none, NOW)).toBe('trial_5d')
  })

  it('queda 1 día → "mañana termina"', () => {
    expect(dueTrialStage(at(0.5), 'free', none, NOW)).toBe('trial_1d')
  })

  it('ya terminó → "tu prueba ha terminado"', () => {
    expect(dueTrialStage(at(-0.1), 'expired', none, NOW)).toBe('trial_ended')
  })

  it('una semana después → "¿te echamos una mano?"', () => {
    expect(dueTrialStage(at(-8), 'expired', none, NOW)).toBe('trial_winback')
  })

  it('pasadas 2 semanas ya no insistimos', () => {
    expect(dueTrialStage(at(-15), 'expired', none, NOW)).toBeNull()
  })

  it('quien ya paga no recibe nada', () => {
    expect(dueTrialStage(at(2), 'pro', none, NOW)).toBeNull()
    expect(dueTrialStage(at(-3), 'business', none, NOW)).toBeNull()
  })

  it('cada email se envía una sola vez', () => {
    expect(dueTrialStage(at(3), 'free', new Set<TrialStage>(['trial_5d']), NOW)).toBeNull()
  })

  it('no vuelve atrás: tras "mañana termina" no manda el de 5 días', () => {
    expect(dueTrialStage(at(4), 'free', new Set<TrialStage>(['trial_1d']), NOW)).toBeNull()
  })

  it('si el cron no pudo enviar el de 5 días, manda directamente el de 1 día', () => {
    expect(dueTrialStage(at(0.8), 'free', none, NOW)).toBe('trial_1d')
  })
})
