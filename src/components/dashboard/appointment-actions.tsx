'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { MoreVertical, CheckCircle, XCircle, UserX, AlertTriangle } from 'lucide-react'
import type { AppointmentStatus } from '@/types/database'
import { cn } from '@/lib/utils'
import { cancelAppointmentAsBusiness } from '@/app/dashboard/actions'

interface Props {
  appointmentId: string
  currentStatus: AppointmentStatus
}

const actions: { label: string; status: AppointmentStatus; icon: React.ElementType; className?: string }[] = [
  { label: 'Confirmar', status: 'confirmed', icon: CheckCircle },
  { label: 'Completar', status: 'completed', icon: CheckCircle, className: 'text-emerald-600' },
  { label: 'Cancelar', status: 'cancelled', icon: XCircle, className: 'text-red-600' },
  { label: 'No presentado', status: 'no_show', icon: UserX, className: 'text-zinc-500' },
]

export function AppointmentActions({ appointmentId, currentStatus }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const close = () => {
    setOpen(false)
    setConfirmingCancel(false)
  }

  const changeStatus = (status: AppointmentStatus) => {
    if (status === 'cancelled') {
      setConfirmingCancel(true)
      return
    }
    close()
    startTransition(async () => {
      await createClient().from('appointments').update({ status }).eq('id', appointmentId)
      router.refresh()
    })
  }

  const cancel = () => {
    startTransition(async () => {
      const result = await cancelAppointmentAsBusiness(appointmentId)
      close()
      setNotice(result)
      setTimeout(() => setNotice(null), 6000)
      router.refresh()
    })
  }

  const canCancel = currentStatus === 'pending' || currentStatus === 'confirmed'
  const availableActions = actions.filter(
    (a) => a.status !== currentStatus && (a.status !== 'cancelled' || canCancel)
  )

  return (
    <div className="relative">
      <button
        onClick={() => (open ? close() : setOpen(true))}
        disabled={pending}
        aria-label="Opciones de la cita"
        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-colors disabled:opacity-50"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={close} />
          <div className="absolute right-0 bottom-full z-20 mb-1 w-60 rounded-xl border border-zinc-100 bg-white py-1 shadow-lg">
            {confirmingCancel ? (
              <div className="p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  ¿Cancelar esta cita?
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Avisaremos al cliente por email y, si pagó señal, se la devolveremos entera.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={cancel}
                    disabled={pending}
                    className="flex-1 rounded-lg bg-red-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {pending ? 'Cancelando…' : 'Sí, cancelar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(false)}
                    disabled={pending}
                    className="flex-1 rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-200"
                  >
                    Volver
                  </button>
                </div>
              </div>
            ) : (
              availableActions.map((action) => (
                <button
                  key={action.status}
                  onClick={() => changeStatus(action.status)}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-zinc-50 transition-colors',
                    action.className ?? 'text-zinc-700'
                  )}
                >
                  <action.icon className="h-4 w-4" />
                  {action.label}
                </button>
              ))
            )}
          </div>
        </>
      )}

      {notice && (
        <div
          role="status"
          className={cn(
            'fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl px-4 py-3 text-sm shadow-lg lg:bottom-6',
            notice.ok ? 'bg-zinc-900 text-white' : 'bg-red-600 text-white'
          )}
        >
          {notice.message}
        </div>
      )}
    </div>
  )
}
