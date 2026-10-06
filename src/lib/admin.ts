import 'server-only'
import { notFound } from 'next/navigation'
import { getSessionUser } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { PLANS, type EffectivePlan } from '@/lib/plans'

/** Tiqo staff: comma-separated emails in ADMIN_EMAILS. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  return admins.includes(email.toLowerCase())
}

/** 404 for everyone else: the admin area doesn't even admit it exists. */
export async function requireAdmin() {
  const user = await getSessionUser()
  if (!user || !isAdminEmail(user.email)) notFound()
  return user
}

interface SubRow {
  business_id: string
  plan: string
  status: string
  current_period_end: string | null
  stripe_subscription_id: string | null
  billing_interval?: string | null
}

interface BizRow {
  id: string
  name: string
  slug: string
  city: string | null
  owner_id: string
  created_at: string
  is_active: boolean
}

interface StatsRow {
  business_id: string
  bookings_total: number
  bookings_30d: number
  last_booking_at: string | null
  customers_total: number
  employees_active: number
  services_active: number
}

export interface AdminBusiness extends BizRow {
  ownerEmail: string | null
  plan: EffectivePlan
  /** Trial: days left (negative once ended). */
  trialDaysLeft: number | null
  pastDue: boolean
  stats: Omit<StatsRow, 'business_id'>
}

export interface AdminOverview {
  businesses: AdminBusiness[]
  owners: number
  paying: { pro: number; business: number }
  trialing: number
  expired: number
  /** Monthly recurring revenue in cents, VAT included (what customers pay). */
  mrr: number
  bookings30d: number
  signups30d: number
  /** Paying owners / owners whose trial is over. */
  conversion: number | null
  signupsByWeek: { week: string; count: number }[]
  /** Cancellation survey, last 90 days. */
  churn: {
    reasons: { reason: string; cancelled: number; retained: number }[]
    recent: { business: string; reason: string; outcome: string; offer: string | null; comment: string | null; created_at: string }[]
  }
}

const DAY_MS = 86_400_000
const RANK: Record<EffectivePlan, number> = { business: 3, pro: 2, free: 1, expired: 0 }

/** Same rules as the business_effective_plan() SQL function, for every owner at once. */
function ownerPlan(subs: SubRow[], now: number): { plan: EffectivePlan; pastDue: boolean; trialEnd: string | null; yearly: boolean } {
  let plan: EffectivePlan = 'expired'
  let pastDue = false
  let yearly = false
  let trialEnd: string | null = null
  for (const s of subs) {
    let p: EffectivePlan = 'expired'
    if ((s.plan === 'pro' || s.plan === 'business') && (s.status === 'active' || s.status === 'past_due')) p = s.plan
    else if (s.plan === 'free' && s.current_period_end && new Date(s.current_period_end).getTime() > now) p = 'free'
    if (RANK[p] > RANK[plan]) {
      plan = p
      pastDue = s.status === 'past_due'
      yearly = s.billing_interval === 'year'
    }
    // The real trial is the longest "free" row (extra locations end at creation).
    if (s.plan === 'free' && s.current_period_end && (!trialEnd || s.current_period_end > trialEnd)) trialEnd = s.current_period_end
  }
  return { plan, pastDue, trialEnd, yearly }
}

export async function loadAdminOverview(now: number = Date.now()): Promise<AdminOverview> {
  const admin = createServiceClient()
  const [{ data: bizData }, { data: subData }, { data: statsData }, usersRes, { data: churnData }] = await Promise.all([
    admin.from('businesses').select('id, name, slug, city, owner_id, created_at, is_active').order('created_at', { ascending: false }),
    admin.from('subscriptions').select('*'),
    admin.rpc('admin_business_stats'),
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from('cancellation_feedback')
      .select('business_id, reason, outcome, offer, comment, created_at')
      .gt('created_at', new Date(now - 90 * DAY_MS).toISOString())
      .order('created_at', { ascending: false }),
  ])

  const businesses = (bizData ?? []) as BizRow[]
  const subs = (subData ?? []) as SubRow[]
  const stats = new Map(((statsData ?? []) as StatsRow[]).map((s) => [s.business_id, s]))
  const emails = new Map((usersRes.data?.users ?? []).map((u) => [u.id, u.email ?? null]))

  const bizOwner = new Map(businesses.map((b) => [b.id, b.owner_id]))
  const subsByOwner = new Map<string, SubRow[]>()
  for (const s of subs) {
    const owner = bizOwner.get(s.business_id)
    if (!owner) continue
    subsByOwner.set(owner, [...(subsByOwner.get(owner) ?? []), s])
  }

  const owners = new Map<string, ReturnType<typeof ownerPlan>>()
  for (const [owner, list] of subsByOwner) owners.set(owner, ownerPlan(list, now))

  const empty = { bookings_total: 0, bookings_30d: 0, last_booking_at: null, customers_total: 0, employees_active: 0, services_active: 0 }
  const rows: AdminBusiness[] = businesses.map((b) => {
    const o = owners.get(b.owner_id) ?? { plan: 'expired' as EffectivePlan, pastDue: false, trialEnd: null, yearly: false }
    const st = stats.get(b.id)
    return {
      ...b,
      ownerEmail: emails.get(b.owner_id) ?? null,
      plan: o.plan,
      pastDue: o.pastDue,
      trialDaysLeft: o.plan === 'pro' || o.plan === 'business' || !o.trialEnd
        ? null
        : Math.ceil((new Date(o.trialEnd).getTime() - now) / DAY_MS),
      stats: st
        ? {
            bookings_total: st.bookings_total, bookings_30d: st.bookings_30d, last_booking_at: st.last_booking_at,
            customers_total: st.customers_total, employees_active: st.employees_active, services_active: st.services_active,
          }
        : empty,
    }
  })

  const ownerPlans = [...owners.values()]
  const pro = ownerPlans.filter((o) => o.plan === 'pro').length
  const business = ownerPlans.filter((o) => o.plan === 'business').length
  const expired = ownerPlans.filter((o) => o.plan === 'expired').length
  const trialing = ownerPlans.filter((o) => o.plan === 'free').length

  // Signups = owners' first business, per ISO-ish week (Monday), last 8 weeks.
  const firstBiz = new Map<string, string>()
  for (const b of [...businesses].reverse()) if (!firstBiz.has(b.owner_id)) firstBiz.set(b.owner_id, b.created_at)
  const monday = (t: number) => {
    const d = new Date(t)
    d.setUTCHours(0, 0, 0, 0)
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
    return d.toISOString().slice(0, 10)
  }
  const weeks = Array.from({ length: 8 }, (_, i) => monday(now - (7 - i) * 7 * DAY_MS))
  const signupsByWeek = weeks.map((week) => ({
    week,
    count: [...firstBiz.values()].filter((c) => monday(new Date(c).getTime()) === week).length,
  }))

  const feedback = (churnData ?? []) as { business_id: string; reason: string; outcome: string; offer: string | null; comment: string | null; created_at: string }[]
  const byReason = new Map<string, { cancelled: number; retained: number }>()
  for (const f of feedback) {
    const r = byReason.get(f.reason) ?? { cancelled: 0, retained: 0 }
    if (f.outcome === 'cancelled') r.cancelled++
    else r.retained++
    byReason.set(f.reason, r)
  }
  const bizName = new Map(businesses.map((b) => [b.id, b.name]))

  return {
    churn: {
      reasons: [...byReason.entries()].map(([reason, v]) => ({ reason, ...v })).sort((a, b) => b.cancelled + b.retained - (a.cancelled + a.retained)),
      recent: feedback.slice(0, 8).map((f) => ({ ...f, business: bizName.get(f.business_id) ?? 'Negocio borrado' })),
    },
    businesses: rows,
    owners: owners.size,
    paying: { pro, business },
    trialing,
    expired,
    // Annual subscriptions count as 1/12 of their price per month.
    mrr: ownerPlans.reduce((sum, o) => {
      if (o.plan !== 'pro' && o.plan !== 'business') return sum
      const p = PLANS[o.plan]
      return sum + (o.yearly ? Math.round(p.yearlyPriceCents / 12) : p.priceCents)
    }, 0),
    bookings30d: rows.reduce((sum, r) => sum + r.stats.bookings_30d, 0),
    signups30d: [...firstBiz.values()].filter((c) => now - new Date(c).getTime() < 30 * DAY_MS).length,
    conversion: pro + business + expired > 0 ? (pro + business) / (pro + business + expired) : null,
    signupsByWeek,
  }
}
