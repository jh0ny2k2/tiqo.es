/** Cookie that remembers the inviter between /r/<code> and onboarding. */
export const REFERRAL_COOKIE = 'tiqo_ref'

export function isReferralCode(code: string | null | undefined): code is string {
  return Boolean(code && /^[a-z0-9]{6,12}$/.test(code))
}

/** Free months each side gets. */
export const REFERRAL_BONUS_DAYS = 30
