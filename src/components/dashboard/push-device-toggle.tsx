'use client'

import { BellRing } from 'lucide-react'
import { usePush } from '@/lib/hooks/use-push'
import { cn } from '@/lib/utils'

const HINTS: Record<string, string> = {
  loading: 'Comprobando…',
  unsupported: 'Este navegador no admite notificaciones. Prueba con Chrome, Edge, Firefox o Safari.',
  'needs-install': 'En iPhone, añade Tiqo a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y actívalo desde ahí.',
  denied: 'Las bloqueaste en el navegador. Permítelas en los ajustes del sitio y vuelve aquí.',
  off: 'Recibe una notificación en este móvil u ordenador con cada reserva, cambio o cancelación.',
  on: 'Activadas en este dispositivo.',
}

/** Per-device push switch for the settings "Avisos" card. */
export function PushDeviceToggle() {
  const { status, busy, error, enable, disable, test } = usePush()
  const on = status === 'on'
  const canToggle = status === 'on' || status === 'off'

  return (
    <div className="py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-900">
            <BellRing className="h-3.5 w-3.5" /> Notificaciones en este dispositivo
          </p>
          <p className="text-xs text-zinc-500">{HINTS[status]}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Notificaciones en este dispositivo"
          disabled={!canToggle || busy}
          onClick={() => (on ? disable() : enable())}
          className={cn('h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', on ? 'bg-zinc-900' : 'bg-zinc-200')}
        >
          <span className={cn('mx-0.5 block h-5 w-5 rounded-full bg-white shadow transition-transform', on ? 'translate-x-5' : 'translate-x-0')} />
        </button>
      </div>
      {on && (
        <button type="button" onClick={test} disabled={busy} className="mt-1.5 text-xs font-medium text-zinc-600 underline hover:text-zinc-900 disabled:opacity-60">
          Enviar una prueba
        </button>
      )}
      {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    </div>
  )
}
