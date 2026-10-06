import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'
import { formatPlanPrice, PLANS, type EffectivePlan } from '@/lib/plans'
import { appUrl } from '@/lib/stripe'
import { formatPrice } from '@/lib/utils'
import { LEGAL } from '@/lib/legal'
import { isEmailConfigured, sendEmail, trialEmailHtml, type TrialEmailData } from '@/lib/notifications'
import { dueTrialStage, TRIAL_STAGES, type TrialStage } from '@/lib/trial-stage'

const DAY_MS = 86_400_000

interface TrialRow {
  business_id: string
  current_period_end: string
  businesses: { name: string; slug: string; owner_id: string; created_at: string } | null
}

interface TrialStats {
  bookings: number
  customers: number
  reviews: number
  rating: number | null
  revenue: number
}

async function loadStats(businessId: string): Promise<TrialStats> {
  const admin = createServiceClient()
  const [{ data: apts }, { data: rating }] = await Promise.all([
    admin.from('appointments').select('customer_id, price, status, start_time').eq('business_id', businessId).neq('status', 'cancelled'),
    admin.rpc('business_rating', { bid: businessId }),
  ])
  const rows = (apts ?? []) as { customer_id: string; price: number; status: string; start_time: string }[]
  const r = (Array.isArray(rating) ? rating[0] : rating) as { avg_rating: number | null; review_count: number } | null
  const now = Date.now()
  return {
    bookings: rows.length,
    customers: new Set(rows.map((a) => a.customer_id)).size,
    reviews: r?.review_count ?? 0,
    rating: r?.avg_rating != null ? Number(r.avg_rating) : null,
    revenue: rows
      .filter((a) => a.status !== 'no_show' && new Date(a.start_time).getTime() < now)
      .reduce((sum, a) => sum + (a.price ?? 0), 0),
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function buildEmail(stage: TrialStage, name: string, slug: string, s: TrialStats): { subject: string; data: TrialEmailData } {
  const billing = `${appUrl()}/dashboard/billing`
  const pro = `Pro: ${formatPlanPrice(PLANS.pro.priceCents)} €/mes`
  const business = `Business: ${formatPlanPrice(PLANS.business.priceCents)} €/mes`
  const prices = `${pro} · ${business} (IVA incluido). Sin permanencia: cancelas cuando quieras.`
  const stats = [
    { value: String(s.bookings), label: s.bookings === 1 ? 'reserva' : 'reservas' },
    { value: String(s.customers), label: s.customers === 1 ? 'cliente' : 'clientes' },
    s.reviews > 0 && s.rating != null
      ? { value: `${s.rating.toFixed(1).replace('.', ',')} ★`, label: plural(s.reviews, 'reseña', 'reseñas') }
      : { value: formatPrice(s.revenue).replace(/,00\s?€/, ' €'), label: 'en citas' },
  ]
  const noBookings = s.bookings === 0
  const footer = `Recibes este email porque tienes una prueba de ${LEGAL.brand} para ${name}. ¿Dudas? Responde a este email o escríbenos a ${LEGAL.email}.`

  switch (stage) {
    case 'trial_5d':
      return {
        subject: noBookings ? `Te quedan 5 días: consigue tu primera reserva` : `Te quedan 5 días · ${plural(s.bookings, 'reserva', 'reservas')} con Tiqo`,
        data: {
          label: 'Tu prueba gratis', title: 'Te quedan 5 días',
          intro: noBookings
            ? `Aún no ha entrado ninguna reserva en ${name}. Es normal al principio: tus clientes tienen que conocer tu enlace.`
            : `Mira lo que ha conseguido ${name} en tu prueba:`,
          stats: noBookings ? undefined : stats,
          lines: noBookings
            ? [
                `1. Pon tu enlace en la bio de Instagram y en Google: ${appUrl()}/negocio/${slug}`,
                '2. Imprime el QR (en tu página → Compartir → Código QR) y ponlo en el espejo o en la caja.',
                '3. Cuando un cliente te escriba por WhatsApp para pedir hora, mándale el enlace.',
                `Para seguir después de la prueba: ${prices}`,
              ]
            : [`Para que tu agenda siga funcionando sin cortes, elige un plan antes de que termine. ${prices}`],
          ctaUrl: billing, ctaLabel: 'Elegir mi plan', footer,
        },
      }
    case 'trial_1d':
      return {
        subject: `Mañana termina tu prueba de Tiqo`,
        data: {
          label: 'Tu prueba gratis', title: 'Mañana termina tu prueba',
          intro: `Si no eliges un plan, mañana ${name} deja de aceptar reservas online. Tus citas, clientes y ajustes se quedan guardados.`,
          stats: noBookings ? undefined : stats,
          lines: [prices, 'Tardas un minuto: eliges el plan, pones la tarjeta y listo. Sin permanencia.'],
          ctaUrl: billing, ctaLabel: 'Seguir con Tiqo', footer,
        },
      }
    case 'trial_ended':
      return {
        subject: `Tu prueba ha terminado: ${name} ya no acepta reservas online`,
        data: {
          label: 'Prueba terminada', title: 'Tu prueba ha terminado',
          intro: `Tu página sigue visible, pero tus clientes ya no pueden reservar online. No hemos borrado nada: en cuanto elijas un plan, todo vuelve a funcionar al momento.`,
          stats: noBookings ? undefined : stats,
          lines: [prices],
          ctaUrl: billing, ctaLabel: 'Reactivar mis reservas', footer,
        },
      }
    case 'trial_winback':
      return {
        subject: `¿Te echamos una mano con ${name}?`,
        data: {
          label: 'Tiqo', title: '¿Te echamos una mano?',
          intro: `Hace una semana que terminó tu prueba. Si algo no te encajó o no tuviste tiempo de probarlo, cuéntanoslo: respondemos personalmente.`,
          lines: [
            'Podemos ayudarte a configurarlo todo (servicios, horarios, equipo) en una llamada de 10 minutos.',
            `Tus datos siguen guardados. ${prices}`,
          ],
          ctaUrl: billing, ctaLabel: 'Volver a Tiqo', footer,
        },
      }
  }
}

/**
 * Trial lifecycle emails (cron, hourly). Only the owner's trial business:
 * extra locations are created with an already-ended "free" row and ride on
 * the Business plan, so they are skipped. Returns how many were sent.
 */
export async function sendTrialEmails(now: number = Date.now()): Promise<number> {
  if (!isEmailConfigured()) return 0
  const admin = createServiceClient()

  const { data, error } = await admin
    .from('subscriptions')
    .select('business_id, current_period_end, businesses(name, slug, owner_id, created_at)')
    .eq('plan', 'free')
    .gt('current_period_end', new Date(now - 15 * DAY_MS).toISOString())
    .lt('current_period_end', new Date(now + 6 * DAY_MS).toISOString())
    .limit(500)
  if (error) {
    console.error('Trial email query failed', error)
    return 0
  }

  let sent = 0
  for (const row of (data ?? []) as unknown as TrialRow[]) {
    const biz = row.businesses
    if (!biz) continue
    // A real trial lasts ~30 days; extra locations end the moment they're created.
    if (new Date(row.current_period_end).getTime() - new Date(biz.created_at).getTime() < 7 * DAY_MS) continue

    try {
      const { data: logRows } = await admin
        .from('notifications_log')
        .select('type')
        .eq('business_id', row.business_id)
        .in('type', TRIAL_STAGES)
        .eq('status', 'sent')
      const already = new Set(((logRows ?? []) as { type: TrialStage }[]).map((l) => l.type))

      const { data: plan } = await admin.rpc('business_effective_plan', { bid: row.business_id })
      const stage = dueTrialStage(row.current_period_end, (plan as EffectivePlan) ?? 'expired', already, now)
      if (!stage) continue

      const { data: owner } = await admin.auth.admin.getUserById(biz.owner_id)
      const email = owner.user?.email
      if (!email) continue

      const { subject, data: content } = buildEmail(stage, biz.name, biz.slug, await loadStats(row.business_id))
      const ok = await sendEmail(email, subject, trialEmailHtml(content), LEGAL.email)
      await admin.from('notifications_log').insert({
        business_id: row.business_id,
        recipient_email: email,
        type: stage,
        channel: 'email',
        status: ok ? 'sent' : 'failed',
        sent_at: ok ? new Date().toISOString() : null,
      })
      if (ok) sent++
    } catch (err) {
      console.error('Trial email failed', row.business_id, err)
    }
  }
  return sent
}
