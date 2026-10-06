'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Maximize, Minimize } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import type { ScreenData, ScreenAppointment } from '@/lib/screen'

interface Props {
  data: ScreenData
  qrDataUrl: string
}

const REFRESH_MS = 30_000

export function FrontDeskScreen({ data, qrDataUrl }: Props) {
  const router = useRouter()
  const [now, setNow] = useState<number | null>(null)
  const [fullscreen, setFullscreen] = useState(false)

  // Clock every second; fresh data from the server every 30 s.
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0)
    const clock = setInterval(() => setNow(Date.now()), 1000)
    const refresh = setInterval(() => router.refresh(), REFRESH_MS)
    return () => { clearTimeout(first); clearInterval(clock); clearInterval(refresh) }
  }, [router])

  // Keep the tablet screen on (re-acquired when the tab becomes visible again).
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null
    const acquire = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
        if (wl && document.visibilityState === 'visible') lock = await wl.request('screen')
      } catch { /* not supported or denied: the screen may sleep */ }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void acquire() }
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('fullscreenchange', onFs)
      void lock?.release().catch(() => {})
    }
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => {})
  }

  const tz = data.business.timezone
  const fmt = (iso: string | number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { timeZone: tz, ...opts }).format(new Date(iso))
  const hm = (iso: string) => fmt(iso, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

  const t = now ?? 0
  const remaining = data.appointments.filter((a) => new Date(a.end).getTime() > t)
  const columns = data.employees.map((e) => {
    const mine = data.appointments.filter((a) => a.employeeId === e.id)
    const current = mine.find((a) => new Date(a.start).getTime() <= t && new Date(a.end).getTime() > t) ?? null
    const next = mine.filter((a) => new Date(a.start).getTime() > t).slice(0, 3)
    return { ...e, current, next }
  })
  // Only professionals with something today (or everyone if the day is empty).
  const visible = columns.some((c) => c.current || c.next.length) ? columns.filter((c) => c.current || c.next.length) : columns

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-white">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 px-6 py-5 sm:px-10">
        <div className="flex min-w-0 items-center gap-4">
          {data.business.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.business.logoUrl} alt="" className="h-14 w-14 rounded-2xl object-cover" />
          )}
          <div className="min-w-0">
            <p className="truncate text-2xl font-bold sm:text-3xl">{data.business.name}</p>
            <p className="text-sm capitalize text-zinc-400 sm:text-base">{now !== null ? fmt(t, { weekday: 'long', day: 'numeric', month: 'long' }) : ' '}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <p className="text-5xl font-black tabular-nums tracking-tight sm:text-6xl" suppressHydrationWarning>
            {now !== null ? fmt(t, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '--:--'}
          </p>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            className="rounded-xl p-2 text-zinc-500 hover:bg-white/10 hover:text-white"
          >
            {fullscreen ? <Minimize className="h-6 w-6" /> : <Maximize className="h-6 w-6" />}
          </button>
        </div>
      </header>

      {/* Professionals */}
      <main className="flex-1 overflow-x-auto px-6 pb-6 sm:px-10">
        <div className="grid h-full gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(visible.length, 1)}, minmax(240px, 1fr))` }}>
          {visible.map((c) => (
            <section key={c.id} className="flex flex-col rounded-3xl bg-white/5 p-5 ring-1 ring-white/10">
              <div className="mb-4 flex items-center gap-3">
                <Avatar src={c.avatarUrl} name={c.name} size="lg" />
                <p className="truncate text-xl font-bold">{c.name}</p>
              </div>

              {c.current ? (
                <NowCard apt={c.current} t={t} hm={hm} />
              ) : (
                <div className="rounded-2xl bg-emerald-500/15 p-4 ring-1 ring-emerald-400/30">
                  <p className="text-sm font-semibold uppercase tracking-wider text-emerald-300">Libre</p>
                  <p className="mt-1 text-zinc-300">{c.next[0] ? `Hasta las ${hm(c.next[0].start)}` : 'El resto del día'}</p>
                </div>
              )}

              <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Después</p>
              {c.next.length === 0 ? (
                <p className="text-zinc-500">Nadie más hoy</p>
              ) : (
                <ul className="space-y-2">
                  {c.next.map((a, i) => (
                    <li key={a.id} className={`flex items-baseline gap-3 rounded-xl px-3 py-2.5 ${i === 0 ? 'bg-white/10' : ''}`}>
                      <span className="text-lg font-bold tabular-nums text-amber-400">{hm(a.start)}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-semibold">{a.customer}</span>
                        <span className="block truncate text-sm text-zinc-400">{a.service}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </main>

      {/* Footer: book online */}
      <footer className="flex items-center justify-between gap-6 border-t border-white/10 px-6 py-4 sm:px-10">
        <p className="text-sm text-zinc-400">
          {remaining.length > 0
            ? `Quedan ${remaining.length} cita${remaining.length !== 1 ? 's' : ''} hoy`
            : 'No quedan más citas hoy'}
        </p>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-lg font-bold">Reserva tu próxima cita</p>
            <p className="text-sm text-zinc-400">Escanea con la cámara del móvil</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt="Código QR para reservar online" className="h-24 w-24 rounded-xl bg-white p-1.5" />
        </div>
      </footer>
    </div>
  )
}

function NowCard({ apt, t, hm }: { apt: ScreenAppointment; t: number; hm: (iso: string) => string }) {
  const start = new Date(apt.start).getTime()
  const end = new Date(apt.end).getTime()
  const pct = Math.min(100, Math.max(0, ((t - start) / (end - start)) * 100))
  const minsLeft = Math.max(0, Math.ceil((end - t) / 60_000))
  return (
    <div className="rounded-2xl bg-amber-400 p-4 text-zinc-950">
      <p className="text-sm font-semibold uppercase tracking-wider opacity-70">Ahora</p>
      <p className="mt-1 truncate text-2xl font-black">{apt.customer}</p>
      <p className="truncate font-medium opacity-80">{apt.service}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-950/15">
        <div className="h-full rounded-full bg-zinc-950" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-sm font-semibold opacity-80">Termina a las {hm(apt.end)} · {minsLeft} min</p>
    </div>
  )
}
