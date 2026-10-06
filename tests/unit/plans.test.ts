import { describe, expect, it } from 'vitest'
import { buildPlanState, FEATURE_PLAN, formatPlanPrice, hasFeature, PLANS } from '@/lib/plans'

describe('planes', () => {
  it('la prueba no incluye funciones de pago', () => {
    expect(hasFeature('free', 'unlimited_employees')).toBe(false)
    expect(hasFeature('free', 'deposits')).toBe(false)
  })

  it('Pro incluye recordatorios por email pero no señal ni WhatsApp', () => {
    expect(hasFeature('pro', 'email_reminders')).toBe(true)
    expect(hasFeature('pro', 'deposits')).toBe(false)
    expect(hasFeature('pro', 'whatsapp_reminders')).toBe(false)
  })

  it('Business incluye todo', () => {
    for (const feature of Object.keys(FEATURE_PLAN) as (keyof typeof FEATURE_PLAN)[]) {
      expect(hasFeature('business', feature)).toBe(true)
    }
  })

  it('un plan caducado no tiene nada', () => {
    expect(hasFeature('expired', 'email_reminders')).toBe(false)
  })

  it('cada función está en el plan que dice la página de precios', () => {
    for (const [feature, plan] of Object.entries(FEATURE_PLAN)) {
      expect(PLANS[plan].features).toContain(feature)
    }
  })

  it('precios: 15 € y 29,99 €', () => {
    expect(formatPlanPrice(PLANS.pro.priceCents)).toBe('15')
    expect(formatPlanPrice(PLANS.business.priceCents)).toBe('29,99')
  })

  it('cuenta los días que quedan de prueba', () => {
    const in10days = new Date(Date.now() + 10 * 86_400_000 - 60_000).toISOString()
    const state = buildPlanState('free', { plan: 'free', status: 'active', current_period_end: in10days })
    expect(state.isTrial).toBe(true)
    expect(state.trialDaysLeft).toBe(10)
  })
})
