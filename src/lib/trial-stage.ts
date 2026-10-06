import type { EffectivePlan } from '@/lib/plans'

/** Emails sent around the end of the 30-day trial, in order. */
export type TrialStage = 'trial_5d' | 'trial_1d' | 'trial_ended' | 'trial_winback'

export const TRIAL_STAGES: TrialStage[] = ['trial_5d', 'trial_1d', 'trial_ended', 'trial_winback']

const DAY_MS = 86_400_000

/**
 * Which trial email is due right now (the cron runs hourly), or null.
 * - trial_5d: 5 days or less left (until the last day).
 * - trial_1d: 24 h or less left.
 * - trial_ended: ended up to 6 days ago and still no paid plan.
 * - trial_winback: 7–14 days after the end, still no paid plan.
 * Paying owners (pro/business) never get any of them. `sent` skips stages
 * already delivered; a late stage replaces earlier ones that were missed.
 */
export function dueTrialStage(
  periodEnd: string | Date,
  effectivePlan: EffectivePlan,
  sent: ReadonlySet<TrialStage>,
  now: number = Date.now(),
): TrialStage | null {
  if (effectivePlan === 'pro' || effectivePlan === 'business') return null

  const left = new Date(periodEnd).getTime() - now
  let stage: TrialStage | null = null
  if (effectivePlan === 'free') {
    if (left <= DAY_MS && left > 0) stage = 'trial_1d'
    else if (left <= 5 * DAY_MS && left > 0) stage = 'trial_5d'
  } else {
    const since = -left
    if (since >= 0 && since < 7 * DAY_MS) stage = 'trial_ended'
    else if (since >= 7 * DAY_MS && since < 14 * DAY_MS) stage = 'trial_winback'
  }
  if (!stage || sent.has(stage)) return null
  // Never go back: once a later email went out, earlier ones are pointless.
  const idx = TRIAL_STAGES.indexOf(stage)
  if (TRIAL_STAGES.slice(idx + 1).some((s) => sent.has(s))) return null
  return stage
}
