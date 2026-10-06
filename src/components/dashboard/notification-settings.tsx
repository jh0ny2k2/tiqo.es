'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Mail, Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { PushDeviceToggle } from './push-device-toggle'

interface Props {
  businessId: string
  notifyBusiness: boolean
  notifyEmployee: boolean
  askForReviews: boolean
  weeklyReport: boolean
  /** Where the business alerts go (contact email or the owner's login email). */
  inbox: string | null
  emailConfigured: boolean
}

type Field = 'notify_new_booking' | 'notify_employee_new_booking' | 'ask_for_reviews' | 'weekly_report'

function Switch({ on, disabled, onClick, label }: { on: boolean; disabled?: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn('h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60', on ? 'bg-zinc-900' : 'bg-zinc-200')}
    >
      <span className={cn('mx-0.5 block h-5 w-5 rounded-full bg-white shadow transition-transform', on ? 'translate-x-5' : 'translate-x-0')} />
    </button>
  )
}

export function NotificationSettings({ businessId, notifyBusiness, notifyEmployee, askForReviews, weeklyReport, inbox, emailConfigured }: Props) {
  const router = useRouter()
  const [values, setValues] = useState({
    notify_new_booking: notifyBusiness,
    notify_employee_new_booking: notifyEmployee,
    ask_for_reviews: askForReviews,
    weekly_report: weeklyReport,
  })
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const toggle = (field: Field) => startTransition(async () => {
    setError(null)
    const next = !values[field]
    setValues((v) => ({ ...v, [field]: next }))
    const { error: updateError } = await createClient().from('businesses').update({ [field]: next }).eq('id', businessId)
    if (updateError) {
      setValues((v) => ({ ...v, [field]: !next }))
      setError('No se pudo guardar. Inténtalo de nuevo.')
      return
    }
    router.refresh()
  })

  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <p className="flex items-center gap-2 font-semibold text-zinc-900">
        <Bell className="h-4 w-4" /> Avisos
      </p>
      <p className="mt-0.5 text-sm text-zinc-500">Notificaciones y emails cuando entra una reserva y después de cada cita.</p>

      <div className="mt-4 divide-y divide-zinc-50">
        <PushDeviceToggle />
        <div className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-900">Avisarme a mí</p>
            <p className="flex items-center gap-1 truncate text-xs text-zinc-500">
              <Mail className="h-3 w-3 shrink-0" />
              {inbox ?? 'Añade un email del negocio arriba'}
            </p>
          </div>
          <Switch on={values.notify_new_booking} disabled={pending} onClick={() => toggle('notify_new_booking')} label="Avisarme a mí" />
        </div>
        <div className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-900">Avisar también al profesional</p>
            <p className="text-xs text-zinc-500">Solo a quienes tienen acceso a la app, y solo de sus propias citas.</p>
          </div>
          <Switch on={values.notify_employee_new_booking} disabled={pending} onClick={() => toggle('notify_employee_new_booking')} label="Avisar también al profesional" />
        </div>
        <div className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-medium text-zinc-900">
              <Star className="h-3.5 w-3.5 text-amber-500" /> Pedir opinión al cliente
            </p>
            <p className="text-xs text-zinc-500">Unas horas después de la cita le llega “¿Qué tal fue?” para dejarte una reseña.</p>
          </div>
          <Switch on={values.ask_for_reviews} disabled={pending} onClick={() => toggle('ask_for_reviews')} label="Pedir opinión al cliente" />
        </div>
        <div className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-900">Informe semanal</p>
            <p className="text-xs text-zinc-500">Cada lunes por la mañana, un resumen de tu semana: citas, ingresos, faltas y un consejo.</p>
          </div>
          <Switch on={values.weekly_report} disabled={pending} onClick={() => toggle('weekly_report')} label="Informe semanal" />
        </div>
      </div>

      <p className="mt-2 text-xs text-zinc-500">
        Los avisos de reserva se envían al email del negocio; si no tienes uno, al email con el que entras en Tiqo.
      </p>
      {!emailConfigured && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          El envío de emails no está configurado en el servidor (RESEND_API_KEY), así que de momento no saldrá ninguno.
        </p>
      )}
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
    </div>
  )
}
