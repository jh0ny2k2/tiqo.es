'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowDown, CheckCircle2 } from 'lucide-react'
import { SlotPicker } from '@/components/booking/slot-picker'
import { Button } from '@/components/ui/button'
import { formatDate, formatTime } from '@/lib/utils'
import { rescheduleMyAppointment } from '@/app/mi-cuenta/citas/actions'

interface Props {
  appointmentId: string
  employeeId: string
  serviceId: string
  durationMinutes: number
  currentStart: string
  employeeHours: { day_of_week: number; start_time: string; end_time: string; is_day_off: boolean }[]
  businessHours: { day_of_week: number; is_closed: boolean }[]
}

const when = (iso: string) => {
  const s = `${formatDate(iso, "EEEE d 'de' MMMM")} · ${formatTime(iso)}`
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function RescheduleFlow({ appointmentId, employeeId, serviceId, durationMinutes, currentStart, employeeHours, businessHours }: Props) {
  const [slot, setSlot] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, startTransition] = useTransition()

  const confirm = () => startTransition(async () => {
    if (!slot) return
    setError(null)
    const res = await rescheduleMyAppointment(appointmentId, slot)
    if (!res.ok) {
      setError(res.message)
      if (res.message.includes('ya no está disponible')) setSlot(null)
      return
    }
    setDone(true)
  })

  if (done && slot) {
    return (
      <div className="py-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <p className="mt-3 text-xl font-bold text-zinc-900">¡Cita cambiada!</p>
        <p className="mt-1 text-zinc-600">{when(slot)}</p>
        <p className="mt-1 text-sm text-zinc-500">Te hemos enviado un email con la nueva hora y avisado al negocio.</p>
        <Link href="/mi-cuenta/citas" className="mt-6 inline-flex rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700">
          Volver a mis citas
        </Link>
      </div>
    )
  }

  if (slot) {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-bold text-zinc-900">Confirma el cambio</h2>
        <div className="rounded-2xl border border-zinc-100 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Antes</p>
          <p className="mt-0.5 text-zinc-500 line-through">{when(currentStart)}</p>
          <ArrowDown className="my-2 h-4 w-4 text-zinc-400" />
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Ahora</p>
          <p className="mt-0.5 text-lg font-bold text-zinc-900">{when(slot)}</p>
        </div>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => { setSlot(null); setError(null) }} disabled={pending}>Elegir otra</Button>
          <Button type="button" onClick={confirm} loading={pending} className="flex-1">Confirmar cambio</Button>
        </div>
      </div>
    )
  }

  return (
    <div>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
      <SlotPicker
        title="Elige la nueva hora"
        employeeId={employeeId}
        serviceId={serviceId}
        durationMinutes={durationMinutes}
        employeeHours={employeeHours}
        businessHours={businessHours}
        rescheduleAppointmentId={appointmentId}
        onSelectSlot={(_, s) => setSlot(s)}
      />
    </div>
  )
}
