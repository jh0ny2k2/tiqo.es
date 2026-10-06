import 'server-only'
import webpush from 'web-push'
import { createServiceClient } from '@/lib/supabase/admin'

export interface PushPayload {
  title: string
  body: string
  /** Opened when the notification is tapped. */
  url: string
  /** Same tag replaces the previous notification instead of stacking. */
  tag?: string
}

let configured = false

export function isPushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
}

function setup(): boolean {
  if (configured) return true
  if (!isPushConfigured()) return false
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:soporte@tiqo.es',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  )
  configured = true
  return true
}

/** Sends to every device of these users. Never throws; returns how many got it. */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean))]
  if (ids.length === 0 || !setup()) return 0

  try {
    const admin = createServiceClient()
    const { data: subs } = await admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .in('user_id', ids)
    if (!subs?.length) return 0

    const body = JSON.stringify(payload)
    const results = await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 12, urgency: 'high' },
        )
        return { id: s.id, ok: true, gone: false }
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        // 404/410: the browser dropped the subscription (app uninstalled, permission revoked).
        return { id: s.id, ok: false, gone: status === 404 || status === 410 }
      }
    }))

    const gone = results.filter((r) => r.gone).map((r) => r.id)
    if (gone.length) await admin.from('push_subscriptions').delete().in('id', gone)
    const okIds = results.filter((r) => r.ok).map((r) => r.id)
    if (okIds.length) {
      await admin.from('push_subscriptions').update({ last_used_at: new Date().toISOString() }).in('id', okIds)
    }
    return okIds.length
  } catch (err) {
    console.error('sendPushToUsers failed', err)
    return 0
  }
}
