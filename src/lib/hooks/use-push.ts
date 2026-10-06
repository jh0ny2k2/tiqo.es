'use client'

import { useCallback, useEffect, useState } from 'react'
import { removePushSubscription, savePushSubscription, sendTestPush } from '@/app/dashboard/push-actions'

/**
 * - unsupported: this browser can't receive push.
 * - needs-install: iPhone/iPad outside the installed app (iOS only allows push from the home screen).
 * - denied: the user blocked notifications in the browser settings.
 */
export type PushStatus = 'loading' | 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'

const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = window.atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function isIOS(): boolean {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

export function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

async function detect(): Promise<{ status: PushStatus; registration?: ServiceWorkerRegistration }> {
  if (!VAPID_KEY || typeof window === 'undefined' || !('serviceWorker' in navigator)) return { status: 'unsupported' }
  if (!('PushManager' in window) || !('Notification' in window)) {
    return { status: isIOS() && !isStandalone() ? 'needs-install' : 'unsupported' }
  }
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  if (Notification.permission === 'denied') return { status: 'denied', registration }
  const sub = await registration.pushManager.getSubscription()
  return { status: sub ? 'on' : 'off', registration }
}

export function usePush() {
  const [status, setStatus] = useState<PushStatus>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    detect()
      .then(async ({ status: s, registration }) => {
        if (cancelled) return
        // Keep the server copy fresh (e.g. after signing in with another account on this device).
        const sub = s === 'on' ? await registration?.pushManager.getSubscription() : null
        if (sub) await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent)
        if (!cancelled) setStatus(s)
      })
      .catch(() => { if (!cancelled) setStatus('unsupported') })
    return () => { cancelled = true }
  }, [])

  const enable = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const registration = await navigator.serviceWorker.ready
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'denied' : 'off')
        return false
      }
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_KEY),
      })
      const saved = await savePushSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent)
      if (!saved) {
        await sub.unsubscribe()
        setError('No se pudieron activar los avisos. Inténtalo de nuevo.')
        return false
      }
      setStatus('on')
      await sendTestPush()
      return true
    } catch (err) {
      console.error('Push subscribe failed', err)
      setError('No se pudieron activar los avisos en este navegador.')
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  const disable = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      if (sub) {
        await removePushSubscription(sub.endpoint)
        await sub.unsubscribe()
      }
      setStatus('off')
    } finally {
      setBusy(false)
    }
  }, [])

  const test = useCallback(async () => {
    setBusy(true)
    try {
      const ok = await sendTestPush()
      if (!ok) setError('No se pudo enviar la prueba. Desactiva y vuelve a activar los avisos.')
      return ok
    } finally {
      setBusy(false)
    }
  }, [])

  return { status, busy, error, enable, disable, test }
}
