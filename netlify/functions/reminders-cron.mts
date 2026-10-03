import type { Config } from '@netlify/functions'

// Netlify Scheduled Function (UTC cron). Calls the Next.js route that sends
// reminders; the route itself checks CRON_SECRET.
export default async () => {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.URL || '').replace(/\/$/, '')
  const secret = process.env.CRON_SECRET
  if (!base || !secret) {
    console.error('reminders-cron: missing NEXT_PUBLIC_APP_URL/URL or CRON_SECRET')
    return
  }

  const res = await fetch(`${base}/api/cron/reminders`, {
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(25_000),
  })
  console.log('reminders-cron:', res.status, await res.text())
}

export const config: Config = {
  schedule: '7 * * * *',
}
