'use client'

import { useEffect, useState } from 'react'
import { BellRing, X, Share, SquarePlus, Download, CheckCircle2 } from 'lucide-react'
import { usePush } from '@/lib/hooks/use-push'
import { Button } from '@/components/ui/button'

const DISMISS_KEY = 'tiqo_push_prompt_dismissed'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Dashboard home card: install the app and turn on booking notifications. */
export function PushPrompt() {
  const { status, busy, error, enable } = usePush()
  const [dismissed, setDismissed] = useState(true)
  const [justEnabled, setJustEnabled] = useState(false)
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setDismissed(localStorage.getItem(DISMISS_KEY) === '1')
      } catch {
        setDismissed(false)
      }
    }, 0)
    // Android/desktop Chrome: offer a one-tap install button.
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => {
      clearTimeout(t)
      window.removeEventListener('beforeinstallprompt', onPrompt)
    }
  }, [])

  const dismiss = () => {
    setDismissed(true)
    try { localStorage.setItem(DISMISS_KEY, '1') } catch { /* private mode */ }
  }

  const install = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    await installEvent.userChoice
    setInstallEvent(null)
  }

  if (justEnabled) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        ¡Listo! Te hemos enviado un aviso de prueba. Así te llegarán las reservas nuevas.
      </div>
    )
  }

  if (dismissed || !['off', 'needs-install'].includes(status)) return null

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <button
        type="button"
        onClick={dismiss}
        aria-label="No mostrar más"
        className="absolute right-3 top-3 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3 pr-8">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-zinc-900">Entérate al momento de cada reserva</p>
          <p className="mt-0.5 text-sm text-zinc-500">
            Activa los avisos y te llegará una notificación al móvil cuando un cliente reserve, cambie o cancele.
          </p>
        </div>
      </div>

      {status === 'needs-install' ? (
        <div className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
          <p className="font-medium text-zinc-900">En iPhone, primero añade Tiqo a tu pantalla de inicio:</p>
          <ol className="mt-2 space-y-1.5">
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">1</span>
              Toca <Share className="inline h-4 w-4" aria-label="Compartir" /> <b>Compartir</b> en Safari.
            </li>
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">2</span>
              Elige <SquarePlus className="inline h-4 w-4" aria-hidden /> <b>Añadir a pantalla de inicio</b>.
            </li>
            <li className="flex items-center gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">3</span>
              Abre Tiqo desde el icono y activa los avisos aquí.
            </li>
          </ol>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" loading={busy} onClick={async () => { if (await enable()) setJustEnabled(true) }}>
            <BellRing className="mr-1.5 h-4 w-4" /> Activar avisos
          </Button>
          {installEvent && (
            <Button type="button" variant="outline" onClick={install}>
              <Download className="mr-1.5 h-4 w-4" /> Instalar la app
            </Button>
          )}
        </div>
      )}
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
    </div>
  )
}
