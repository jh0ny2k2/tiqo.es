import 'server-only'
import { addDays, getDay, getHours, startOfWeek } from 'date-fns'
import { tz } from '@date-fns/tz'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { formatDate, formatPrice } from '@/lib/utils'
import { isEmailConfigured, sendEmail, trialEmailHtml } from '@/lib/notifications'
import { buildWeekReport, isEmptyReport, summarizeWeek, type WeekAppointment, type WeekReport } from '@/lib/weekly-summary'

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const TIMEZONE = 'Europe/Madrid'

const change = (n: number | null, invert = false) => {
  if (n === null || n === 0) return ''
  const good = invert ? n < 0 : n > 0
  return ` (${n > 0 ? '+' : ''}${n} % ${good ? '↑' : '↓'})`
}

function buildEmail(businessName: string, from: Date, to: Date, r: WeekReport) {
  const c = r.current
  const range = `${formatDate(from, "d 'de' MMMM")} – ${formatDate(addDays(to, -1), "d 'de' MMMM")}`
  const lines: string[] = []
  const vs = r.change.appointments !== null
    ? `Frente a la semana anterior: ${c.appointments} citas${change(r.change.appointments)} e ingresos de ${formatPrice(c.revenue)}${change(r.change.revenue)}.`
    : null
  if (vs) lines.push(vs)
  if (c.newCustomers > 0) lines.push(`👋 ${c.newCustomers} ${c.newCustomers === 1 ? 'cliente nuevo' : 'clientes nuevos'}.`)
  if (c.topService) lines.push(`✂️ Servicio estrella: ${c.topService.name} (${c.topService.count}).`)
  if (c.topEmployee) lines.push(`🏆 Más citas: ${c.topEmployee.name} (${c.topEmployee.count}).`)
  if (c.busiestDay) lines.push(`📅 Tu día más fuerte fue el ${DAY_NAMES[c.busiestDay.dow]} (${c.busiestDay.count} citas).`)
  if (c.cancellations > 0) lines.push(`↩️ ${c.cancellations} ${c.cancellations === 1 ? 'cancelación' : 'cancelaciones'}.`)
  if (c.reviews > 0 && c.avgRating !== null) lines.push(`⭐ ${c.reviews} ${c.reviews === 1 ? 'reseña nueva' : 'reseñas nuevas'}, con una media de ${c.avgRating.toFixed(1).replace('.', ',')}.`)
  if (r.tip) lines.push(`💡 ${r.tip}`)

  return {
    subject: `Tu semana en ${businessName}: ${c.appointments} citas, ${formatPrice(c.revenue)}`,
    html: trialEmailHtml({
      label: 'Informe semanal',
      title: `Tu semana: ${range}`,
      intro: c.appointments > 0 ? `Así ha ido ${businessName} la semana pasada:` : `La semana pasada no hubo citas en ${businessName}.`,
      stats: [
        { value: String(c.appointments), label: c.appointments === 1 ? 'cita' : 'citas' },
        { value: formatPrice(c.revenue).replace(/,00\s?€/, ' €'), label: 'ingresos' },
        { value: String(c.noShows), label: c.noShows === 1 ? 'no vino' : 'no vinieron' },
      ],
      lines,
      ctaUrl: `${appUrl()}/dashboard/stats`,
      ctaLabel: 'Ver mis estadísticas',
      footer: 'Recibes este informe cada lunes. Puedes desactivarlo en Configuración → Avisos.',
    }),
  }
}

/**
 * Monday-morning report for every active business (cron, hourly). Sent once
 * per business and week, between 8:00 and 12:00 Madrid time, skipping empty
 * weeks and expired plans. Returns how many were sent.
 */
export async function sendWeeklyReports(now: number = Date.now()): Promise<number> {
  if (!isEmailConfigured()) return 0
  const inTz = tz(TIMEZONE)
  const nowDate = new Date(now)
  if (getDay(nowDate, { in: inTz }) !== 1) return 0
  const hour = getHours(nowDate, { in: inTz })
  if (hour < 8 || hour >= 12) return 0

  const thisMonday = startOfWeek(nowDate, { weekStartsOn: 1, in: inTz })
  const lastMonday = addDays(thisMonday, -7, { in: inTz })
  const prevMonday = addDays(thisMonday, -14, { in: inTz })
  const weekKey = formatDate(lastMonday, 'yyyy-MM-dd')
  const logType = `weekly_report_${weekKey}`

  const admin = createServiceClient()
  const { data: businesses } = await admin
    .from('businesses')
    .select('id, name, owner_id, timezone')
    .eq('is_active', true)
    .eq('weekly_report', true)
  let sent = 0

  for (const biz of (businesses ?? []) as { id: string; name: string; owner_id: string; timezone: string | null }[]) {
    try {
      const { count: already } = await admin
        .from('notifications_log')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', biz.id)
        .eq('type', logType)
        .eq('status', 'sent')
      if (already) continue

      const { data: plan } = await admin.rpc('business_effective_plan', { bid: biz.id })
      if (!plan || plan === 'expired') continue

      const [{ data: apts }, { count: newCurrent }, { count: newPrevious }, { data: reviewsCur }] = await Promise.all([
        admin
          .from('appointments')
          .select('start_time, status, price, services(name), employees(name)')
          .eq('business_id', biz.id)
          .gte('start_time', prevMonday.toISOString())
          .lt('start_time', thisMonday.toISOString()),
        admin.from('customers').select('id', { count: 'exact', head: true }).eq('business_id', biz.id)
          .gte('created_at', lastMonday.toISOString()).lt('created_at', thisMonday.toISOString()),
        admin.from('customers').select('id', { count: 'exact', head: true }).eq('business_id', biz.id)
          .gte('created_at', prevMonday.toISOString()).lt('created_at', lastMonday.toISOString()),
        admin.from('reviews').select('rating').eq('business_id', biz.id).eq('is_public', true)
          .gte('created_at', lastMonday.toISOString()).lt('created_at', thisMonday.toISOString()),
      ])

      type Row = { start_time: string; status: string; price: number; services: { name: string } | null; employees: { name: string } | null }
      const rows: WeekAppointment[] = ((apts ?? []) as unknown as Row[]).map((a) => ({
        start_time: a.start_time, status: a.status, price: a.price, service: a.services?.name ?? null, employee: a.employees?.name ?? null,
      }))
      const timeZone = biz.timezone || TIMEZONE
      const inWeek = (from: Date, to: Date) => rows.filter((r) => {
        const t = new Date(r.start_time).getTime()
        return t >= from.getTime() && t < to.getTime()
      })
      const report = buildWeekReport(
        summarizeWeek(inWeek(lastMonday, thisMonday), { newCustomers: newCurrent ?? 0, ratings: ((reviewsCur ?? []) as { rating: number }[]).map((r) => r.rating) }, timeZone),
        summarizeWeek(inWeek(prevMonday, lastMonday), { newCustomers: newPrevious ?? 0, ratings: [] }, timeZone),
      )
      if (isEmptyReport(report)) continue

      const { data: owner } = await admin.auth.admin.getUserById(biz.owner_id)
      const email = owner.user?.email
      if (!email) continue

      const { subject, html } = buildEmail(biz.name, lastMonday, thisMonday, report)
      const ok = await sendEmail(email, subject, html)
      await admin.from('notifications_log').insert({
        business_id: biz.id, recipient_email: email, type: logType, channel: 'email',
        status: ok ? 'sent' : 'failed', sent_at: ok ? new Date().toISOString() : null,
      })
      if (ok) sent++
    } catch (err) {
      console.error('Weekly report failed', biz.id, err)
    }
  }
  return sent
}

/** For previews only. */
export const __buildWeeklyEmail = buildEmail
