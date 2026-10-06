'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Cookie } from 'lucide-react'

const GA_ID = process.env.NEXT_PUBLIC_GA_ID
const STORAGE_KEY = 'tiqo-cookie-consent'
export const OPEN_CONSENT_EVENT = 'tiqo:open-cookie-settings'

type Choice = 'granted' | 'denied'

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

function readChoice(): Choice | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'granted' || v === 'denied' ? v : null
  } catch {
    return null
  }
}

function loadAnalytics() {
  if (!GA_ID || document.getElementById('ga4-script')) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag(...args: unknown[]) { window.dataLayer!.push(args) }
  window.gtag('js', new Date())
  window.gtag('config', GA_ID)
  const s = document.createElement('script')
  s.id = 'ga4-script'
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(s)
}

/**
 * Cookie banner + Google Analytics 4. Analytics loads ONLY after the visitor
 * accepts. Without NEXT_PUBLIC_GA_ID the site only sets technical cookies, so
 * no banner is shown (they're exempt from consent under LSSI art. 22.2).
 */
export function AnalyticsConsent() {
  const [open, setOpen] = useState(false)
  // The counter tablet screen shows no banner (nobody there to answer it).
  const onScreen = usePathname()?.startsWith('/pantalla/') ?? false

  useEffect(() => {
    if (!GA_ID) return
    const choice = readChoice()
    if (choice === 'granted') loadAnalytics()
    // Deferred so the banner mounts after hydration without a sync setState in the effect.
    const t = choice === null ? setTimeout(() => setOpen(true), 0) : undefined
    const reopen = () => setOpen(true)
    window.addEventListener(OPEN_CONSENT_EVENT, reopen)
    return () => {
      if (t) clearTimeout(t)
      window.removeEventListener(OPEN_CONSENT_EVENT, reopen)
    }
  }, [])

  const choose = (choice: Choice) => {
    try { localStorage.setItem(STORAGE_KEY, choice) } catch {}
    setOpen(false)
    if (choice === 'granted') loadAnalytics()
    // Revoking after GA ran: a reload stops it; its cookies expire on their own.
    else if (document.getElementById('ga4-script')) window.location.reload()
  }

  if (!GA_ID || !open || onScreen) return null

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Preferencias de cookies"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-[60] mx-auto max-w-xl rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xl sm:bottom-4 sm:p-5"
    >
      <div className="flex gap-3">
        <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-900">¿Nos dejas medir las visitas?</p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            Usamos cookies técnicas para que la web funcione. Con tu permiso, también usaremos Google Analytics para saber
            cuánta gente nos visita y mejorar la web. Más información en la{' '}
            <Link href="/legal/cookies" className="font-medium text-zinc-700 underline">política de cookies</Link>.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => choose('denied')}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              Rechazar
            </button>
            <button
              type="button"
              onClick={() => choose('granted')}
              className="rounded-xl bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              Aceptar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Button to reopen the banner (used on the cookie policy page). */
export function CookieSettingsButton() {
  if (!GA_ID) return null
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
    >
      Cambiar mis preferencias de cookies
    </button>
  )
}
