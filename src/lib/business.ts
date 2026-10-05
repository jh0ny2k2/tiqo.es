import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createClient, getSessionUser } from '@/lib/supabase/server'
import { buildPlanState, type EffectivePlan, type PlanState, type SubscriptionRow } from '@/lib/plans'

export const ACTIVE_BUSINESS_COOKIE = 'tiqo_business'

export interface BusinessSummary {
  id: string
  name: string
  slug: string
  logo_url: string | null
  city: string | null
}

export interface Membership {
  business_id: string
  role: 'owner' | 'employee'
  business: BusinessSummary
}

export interface CurrentBusiness {
  user: User
  businessId: string
  role: 'owner' | 'employee'
  business: BusinessSummary
  memberships: Membership[]
  plan: PlanState
  subscription: SubscriptionRow | null
  /** The employee profile linked to this user in the active business (staff accounts). */
  employeeId: string | null
}

interface MembershipRow {
  business_id: string
  role: 'owner' | 'employee'
  businesses: BusinessSummary | BusinessSummary[] | null
}

function planFromRow(sub: SubscriptionRow | null): EffectivePlan {
  if (!sub) return 'free'
  if ((sub.plan === 'pro' || sub.plan === 'business') && ['active', 'past_due'].includes(sub.status)) return sub.plan
  if (sub.plan === 'free' && (!sub.current_period_end || new Date(sub.current_period_end) > new Date())) return 'free'
  return 'expired'
}

interface DashboardContextRow {
  memberships: Membership[]
  active_business_id?: string
  effective_plan?: EffectivePlan
  subscription?: SubscriptionRow | null
  employee_id?: string | null
}

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Pre-010 path: same data in several round trips. */
async function loadContextLegacy(supabase: Supabase, userId: string, preferred: string | undefined): Promise<DashboardContextRow> {
  const { data } = await supabase
    .from('business_members')
    .select('business_id, role, businesses(id, name, slug, logo_url, city)')
    .eq('user_id', userId)
    .in('role', ['owner', 'employee'])
    .order('created_at')

  const memberships: Membership[] = ((data ?? []) as unknown as MembershipRow[])
    .map((m) => ({
      business_id: m.business_id,
      role: m.role,
      business: (Array.isArray(m.businesses) ? m.businesses[0] : m.businesses) as BusinessSummary,
    }))
    .filter((m) => m.business)
  if (memberships.length === 0) return { memberships }

  const active = memberships.find((m) => m.business_id === preferred) ?? memberships[0]
  const [{ data: effective, error: planError }, { data: sub }, { data: ownEmployee }] = await Promise.all([
    supabase.rpc('business_effective_plan', { bid: active.business_id }),
    supabase
      .from('subscriptions')
      .select('plan, status, current_period_end, stripe_customer_id, stripe_subscription_id')
      .eq('business_id', active.business_id)
      .maybeSingle(),
    supabase.from('employees').select('id').eq('business_id', active.business_id).eq('user_id', userId).maybeSingle(),
  ])
  const subscription = sub as SubscriptionRow | null
  return {
    memberships,
    active_business_id: active.business_id,
    // RPC missing (migration 007 not applied yet): derive from the row.
    effective_plan: planError ? planFromRow(subscription) : ((effective as EffectivePlan | null) ?? 'expired'),
    subscription,
    employee_id: (ownEmployee as { id: string } | null)?.id ?? null,
  }
}

export const getCurrentBusiness = cache(async (): Promise<CurrentBusiness> => {
  const supabase = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/auth/login')

  const preferred = (await cookies()).get(ACTIVE_BUSINESS_COOKIE)?.value

  // One round trip (migration 010); falls back to the legacy queries.
  const { data: rpcData, error: rpcError } = await supabase.rpc('dashboard_context', { p_preferred: preferred ?? null })
  const ctx: DashboardContextRow = !rpcError && rpcData
    ? (rpcData as DashboardContextRow)
    : await loadContextLegacy(supabase, user.id, preferred)

  const memberships = (ctx.memberships ?? []).filter((m) => m.business)
  if (memberships.length === 0) {
    const accountType = user.user_metadata?.account_type ?? 'business'
    redirect(accountType === 'customer' ? '/explorar' : '/auth/onboarding')
  }

  const active = memberships.find((m) => m.business_id === ctx.active_business_id) ?? memberships[0]
  const subscription = ctx.subscription ?? null

  return {
    user,
    businessId: active.business_id,
    role: active.role,
    business: active.business,
    memberships,
    plan: buildPlanState(ctx.effective_plan ?? 'expired', subscription),
    subscription,
    employeeId: ctx.employee_id ?? null,
  }
})

export async function requireOwner(): Promise<CurrentBusiness> {
  const ctx = await getCurrentBusiness()
  if (ctx.role !== 'owner') redirect('/dashboard')
  return ctx
}
