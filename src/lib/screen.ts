import 'server-only'
import { addDays } from 'date-fns'
import { tz } from '@date-fns/tz'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { formatDate, zonedDateTime } from '@/lib/utils'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function screenUrl(token: string): string {
  return `${appUrl()}/pantalla/${token}`
}

export async function getScreenToken(businessId: string): Promise<string | null> {
  const { data } = await createServiceClient().from('screen_tokens').select('token').eq('business_id', businessId).maybeSingle()
  return (data?.token as string | undefined) ?? null
}

/** Creates the link, or replaces it (the old one stops working). */
export async function rotateScreenToken(businessId: string): Promise<string> {
  const token = crypto.randomUUID()
  const { error } = await createServiceClient()
    .from('screen_tokens')
    .upsert({ business_id: businessId, token, created_at: new Date().toISOString() }, { onConflict: 'business_id' })
  if (error) throw error
  return token
}

export async function disableScreen(businessId: string): Promise<void> {
  await createServiceClient().from('screen_tokens').delete().eq('business_id', businessId)
}

/** "Laura García" → "Laura G." (the tablet is visible to everyone in the shop). */
export function shortName(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Cliente'
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[1][0].toUpperCase()}.`
}

export interface ScreenAppointment {
  id: string
  employeeId: string
  start: string
  end: string
  customer: string
  service: string
}

export interface ScreenData {
  business: { name: string; slug: string; logoUrl: string | null; timezone: string }
  employees: { id: string; name: string; avatarUrl: string | null }[]
  appointments: ScreenAppointment[]
  bookingUrl: string
}

/** Everything the counter screen shows, or null if the link isn't valid. */
export async function loadScreenData(token: string): Promise<ScreenData | null> {
  if (!UUID_RE.test(token)) return null
  const admin = createServiceClient()
  const { data: link } = await admin.from('screen_tokens').select('business_id').eq('token', token).maybeSingle()
  if (!link) return null

  const { data: biz } = await admin
    .from('businesses')
    .select('id, name, slug, logo_url, timezone, is_active')
    .eq('id', link.business_id)
    .maybeSingle()
  if (!biz || !biz.is_active) return null

  const timeZone = (biz.timezone as string) || 'Europe/Madrid'
  const today = formatDate(new Date(), 'yyyy-MM-dd', timeZone)
  const from = zonedDateTime(today, '00:00', timeZone)
  const to = addDays(from, 1, { in: tz(timeZone) })

  const [{ data: emps }, { data: apts }] = await Promise.all([
    admin.from('employees').select('id, name, avatar_url').eq('business_id', biz.id).eq('is_active', true).order('name'),
    admin
      .from('appointments')
      .select('id, employee_id, start_time, end_time, customers(name), services(name)')
      .eq('business_id', biz.id)
      .in('status', ['pending', 'confirmed', 'completed'])
      .gte('start_time', from.toISOString())
      .lt('start_time', to.toISOString())
      .order('start_time'),
  ])

  type Row = { id: string; employee_id: string; start_time: string; end_time: string; customers: { name: string } | null; services: { name: string } | null }
  return {
    business: { name: biz.name as string, slug: biz.slug as string, logoUrl: (biz.logo_url as string | null) ?? null, timezone: timeZone },
    employees: ((emps ?? []) as { id: string; name: string; avatar_url: string | null }[]).map((e) => ({ id: e.id, name: e.name, avatarUrl: e.avatar_url })),
    appointments: ((apts ?? []) as unknown as Row[]).map((a) => ({
      id: a.id,
      employeeId: a.employee_id,
      start: a.start_time,
      end: a.end_time,
      customer: shortName(a.customers?.name),
      service: a.services?.name ?? 'Cita',
    })),
    bookingUrl: `${appUrl()}/negocio/${biz.slug}`,
  }
}
