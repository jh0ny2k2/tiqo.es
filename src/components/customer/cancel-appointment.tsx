'use client'

import { useState, useTransition } from 'react'
import { XCircle, Phone } from 'lucide-react'
import { cancelMyAppointment } from '@/app/mi-cuenta/citas/actions'
import { cn } from '@/lib/utils'

interface Props {
  appointmentId: string
  canCancel: boolean
  policyHours: number
  phone: string | null
  hasPaidDeposit: boolean
  dark?: boolean
}

export function CancelAppointment({ appointmentId, canCancel, policyHours, phone, hasPaidDeposit, dark = false }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const muted = dark ? 'text-white/50' : 'text-zinc-400'

  if (result) {
    return (
      <p className={cn('text-xs font-medium', result.ok ? (dark ? 'text-emerald-300' : 'text-emerald-600') : 'text-red-500')}>
        {result.message}
      </p>
    )
  }

  if (!canCancel) {
    return (
      <p className={cn('flex flex-wrap items-center gap-1 text-xs', muted)}>
        Ya no se puede cancelar online (menos de {policyHours} h).
        {phone && (
          <a href={`tel:${phone}`} className={cn('inline-flex items-center gap-1 font-medium underline', dark ? 'text-white/80' : 'text-zinc-600')}>
            <Phone className="h-3 w-3" />{phone}
          </a>
        )}
      </p>
    )
  }

  if (confirming) {
    return (
      <div className={cn('flex flex-wrap items-center gap-2 rounded-xl px-3 py-2', dark ? 'bg-white/10' : 'bg-red-50')}>
        <span className={cn('text-xs font-medium', dark ? 'text-white' : 'text-red-700')}>
          ¿Cancelar esta cita?{hasPaidDeposit ? ' Te devolveremos la señal.' : ''}
        </span>
        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(async () => setResult(await cancelMyAppointment(appointmentId)))}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {pending ? 'Cancelando…' : 'Sí, cancelar'}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className={cn('rounded-lg px-3 py-1.5 text-xs font-medium', dark ? 'text-white/70 hover:bg-white/10' : 'text-zinc-600 hover:bg-white')}
          >
            No
          </button>
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium transition-colors',
        dark ? 'text-white/60 hover:text-white' : 'text-zinc-500 hover:text-red-600'
      )}
    >
      <XCircle className="h-3.5 w-3.5" />
      Cancelar cita
      <span className={muted}>· gratis hasta {policyHours} h antes</span>
    </button>
  )
}
