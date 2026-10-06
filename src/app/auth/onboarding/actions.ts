'use server'

import { cookies } from 'next/headers'
import { createClient, getSessionUser } from '@/lib/supabase/server'
import { REFERRAL_COOKIE, isReferralCode } from '@/lib/referral-code'

/**
 * Right after the first business is created: if the owner came through an
 * invitation link, link both businesses and add the bonus trial month.
 * The database decides whether it's valid (new account, not their own code…).
 */
export async function claimReferral(): Promise<boolean> {
  const user = await getSessionUser()
  if (!user) return false
  const jar = await cookies()
  const fromMeta = String(user.user_metadata?.referral_code ?? '').toLowerCase()
  const code = jar.get(REFERRAL_COOKIE)?.value ?? fromMeta
  if (!isReferralCode(code)) return false

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('claim_referral', { p_code: code })
  if (error) console.error('claim_referral failed', error)
  jar.delete(REFERRAL_COOKIE)
  return data === true
}
