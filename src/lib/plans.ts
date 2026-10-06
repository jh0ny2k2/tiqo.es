export type PlanId = 'free' | 'pro' | 'business'
export type BillingInterval = 'month' | 'year'
export type EffectivePlan = PlanId | 'expired'

export type Feature =
  | 'unlimited_employees'
  | 'email_reminders'
  | 'advanced_stats'
  | 'branding'
  | 'priority_support'
  | 'whatsapp_reminders'
  | 'deposits'
  | 'multi_location'
  | 'api_access'

export interface PlanConfig {
  id: PlanId
  name: string
  priceCents: number
  /** Annual price: 10 months, i.e. 2 months free. */
  yearlyPriceCents: number
  tagline: string
  maxEmployees: number
  maxLocations: number
  features: Feature[]
  highlights: string[]
}

const PRO_FEATURES: Feature[] = [
  'unlimited_employees', 'email_reminders', 'advanced_stats', 'branding', 'priority_support',
]

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Prueba',
    priceCents: 0,
    yearlyPriceCents: 0,
    tagline: '1 mes gratis, sin tarjeta',
    maxEmployees: 1,
    maxLocations: 1,
    features: [],
    highlights: ['1 profesional', 'Reservas online', 'Página de negocio', 'Gestión básica de citas', 'Válido durante 30 días'],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceCents: 1500,
    yearlyPriceCents: 15000,
    tagline: 'Para negocios en crecimiento',
    maxEmployees: Infinity,
    maxLocations: 1,
    features: PRO_FEATURES,
    highlights: ['Profesionales ilimitados', 'Acceso al panel para tu equipo', 'Recordatorios por email', 'Estadísticas avanzadas', 'Color de marca en tu página', 'Soporte prioritario'],
  },
  business: {
    id: 'business',
    name: 'Business',
    priceCents: 2999,
    yearlyPriceCents: 29990,
    tagline: 'Para negocios con varios locales',
    maxEmployees: Infinity,
    maxLocations: 3,
    features: [...PRO_FEATURES, 'whatsapp_reminders', 'deposits', 'multi_location', 'api_access'],
    highlights: ['Todo lo de Pro', 'Recordatorios por WhatsApp y SMS', 'Cobro de señal al reservar', 'Hasta 3 locales', 'Acceso a la API'],
  },
}

export const FEATURE_PLAN: Record<Feature, PlanId> = {
  unlimited_employees: 'pro',
  email_reminders: 'pro',
  advanced_stats: 'pro',
  branding: 'pro',
  priority_support: 'pro',
  whatsapp_reminders: 'business',
  deposits: 'business',
  multi_location: 'business',
  api_access: 'business',
}

export function hasFeature(plan: EffectivePlan, feature: Feature): boolean {
  if (plan === 'expired') return false
  return PLANS[plan].features.includes(feature)
}

export interface SubscriptionRow {
  plan: string
  status: string
  current_period_end: string | null
  stripe_customer_id?: string | null
  stripe_subscription_id?: string | null
  billing_interval?: string | null
}

export interface PlanState {
  plan: EffectivePlan
  isTrial: boolean
  trialDaysLeft: number | null
  expired: boolean
  periodEnd: string | null
  status: string | null
}

/** effective comes from the `business_effective_plan` RPC; sub is the business's own row. */
export function buildPlanState(effective: EffectivePlan, sub: SubscriptionRow | null): PlanState {
  const isTrial = effective === 'free'
  const periodEnd = sub?.current_period_end ?? null
  const trialDaysLeft = isTrial && periodEnd
    ? Math.max(0, Math.ceil((new Date(periodEnd).getTime() - Date.now()) / 86_400_000))
    : null
  return {
    plan: effective,
    isTrial,
    trialDaysLeft,
    expired: effective === 'expired',
    periodEnd,
    status: sub?.status ?? null,
  }
}

export function formatPlanPrice(cents: number): string {
  if (cents === 0) return '0'
  const euros = cents / 100
  return Number.isInteger(euros) ? String(euros) : euros.toFixed(2).replace('.', ',')
}

/** What the plan costs per month when paid yearly (e.g. 150 €/año → 12,50). */
export function yearlyMonthlyCents(plan: PlanConfig): number {
  return Math.round(plan.yearlyPriceCents / 12)
}

/** Saving of the annual plan versus 12 monthly payments, in cents. */
export function yearlySavingCents(plan: PlanConfig): number {
  return plan.priceCents * 12 - plan.yearlyPriceCents
}
