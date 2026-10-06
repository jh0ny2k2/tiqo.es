'use server'

import { createClient, getSessionUser } from '@/lib/supabase/server'
import { sendPushToUsers } from '@/lib/push'

interface SerializedSubscription {
  endpoint: string
  keys?: { p256dh?: string; auth?: string }
}

export async function savePushSubscription(sub: SerializedSubscription, userAgent: string): Promise<boolean> {
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return false
  const supabase = await createClient()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
    p_user_agent: userAgent.slice(0, 300),
  })
  if (error) console.error('save_push_subscription failed', error)
  return !error
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const supabase = await createClient()
  // RLS: users can only delete their own subscriptions.
  await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
}

export async function sendTestPush(): Promise<boolean> {
  const user = await getSessionUser()
  if (!user) return false
  const sent = await sendPushToUsers([user.id], {
    title: '¡Avisos activados!',
    body: 'Así te avisaremos cuando entre una reserva nueva.',
    url: '/dashboard',
    tag: 'test',
  })
  return sent > 0
}
