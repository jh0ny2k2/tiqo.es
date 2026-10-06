'use client'

import { useMemo, useState, useTransition } from 'react'
import { addDays } from 'date-fns'
import { AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { cn, inAppTz, zonedDateTime } from '@/lib/utils'

interface Props {
  businessId: string
  employees: { id: string; name: string }[]
  prefillDate: string // yyyy-MM-dd
  prefillTime: string // HH:mm
  prefillEmployeeId?: string
  /** Owners can close the whole business; staff only block their own agenda. */
  canBlockBusiness: boolean
  onDone: () => void
}

const DURATIONS = [
  { label: '30 min', minutes: 30 },
  { label: '1 h', minutes: 60 },
  { label: '2 h', minutes: 120 },
  { label: 'Resto del día', minutes: null },
] as const

const REASONS = ['Comida', 'Recado', 'Médico', 'Descanso']

const field = 'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none'

export function QuickBlockForm({ businessId, employees, prefillDate, prefillTime, prefillEmployeeId, canBlockBusiness, onDone }: Props) {
  const [who, setWho] = useState(prefillEmployeeId ?? (canBlockBusiness ? '' : employees[0]?.id ?? ''))
  const [date, setDate] = useState(prefillDate)
  const [time, setTime] = useState(prefillTime)
  const [duration, setDuration] = useState<number | null>(60)
  const [reason, setReason] = useState('Comida')
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const range = useMemo(() => {
    if (!date || !time) return null
    const start = zonedDateTime(date, time)
    // "Resto del día" ends at midnight (absences are clipped to opening hours anyway).
    const end = duration ? new Date(start.getTime() + duration * 60_000) : addDays(zonedDateTime(date, '00:00'), 1, { in: inAppTz })
    return { start, end }
  }, [date, time, duration])

  const save = () => startTransition(async () => {
    setError(null)
    if (!range) return setError('Elige día y hora.')
    if (!canBlockBusiness && !who) return setError('Elige el profesional.')
    const supabase = createClient()

    // Existing bookings stay: warn so the owner can move or cancel them.
    let overlapping = supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .in('status', ['pending', 'confirmed'])
      .lt('start_time', range.end.toISOString())
      .gt('end_time', range.start.toISOString())
    if (who) overlapping = overlapping.eq('employee_id', who)
    const { count } = await overlapping

    if (count && !warning) {
      setWarning(`Ya hay ${count} cita${count !== 1 ? 's' : ''} en ese rato. No se cancela${count !== 1 ? 'n' : ''} sola${count !== 1 ? 's' : ''}: pulsa otra vez para bloquear igualmente.`)
      return
    }

    const { error: insertError } = await supabase.from('blocked_times').insert({
      business_id: businessId,
      employee_id: who || null,
      start_time: range.start.toISOString(),
      end_time: range.end.toISOString(),
      reason: reason.trim() || null,
    })
    if (insertError) return setError('No se pudo bloquear. Inténtalo de nuevo.')
    onDone()
  })

  return (
    <div className="space-y-4">
      <div>
        <span className="mb-1 block text-xs font-medium text-zinc-600">¿Quién?</span>
        <select value={who} onChange={(e) => { setWho(e.target.value); setWarning(null) }} className={field}>
          {canBlockBusiness && <option value="">Todo el negocio</option>}
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Día</span>
          <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setWarning(null) }} className={field} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Desde</span>
          <input type="time" step={900} value={time} onChange={(e) => { setTime(e.target.value); setWarning(null) }} className={field} />
        </label>
      </div>

      <div>
        <span className="mb-1 block text-xs font-medium text-zinc-600">Durante</span>
        <div className="grid grid-cols-4 gap-1.5">
          {DURATIONS.map((d) => (
            <button
              key={d.label}
              type="button"
              onClick={() => { setDuration(d.minutes); setWarning(null) }}
              className={cn('rounded-lg border px-1 py-2 text-xs font-medium', duration === d.minutes ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50')}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-xs font-medium text-zinc-600">Motivo <span className="font-normal text-zinc-500">(solo lo ve tu equipo)</span></span>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={cn('rounded-full border px-3 py-1 text-xs', reason === r ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50')}
            >
              {r}
            </button>
          ))}
        </div>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} placeholder="Otro motivo" className={field} />
      </div>

      {warning && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {warning}
        </p>
      )}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

      <Button type="button" className="w-full" onClick={save} loading={pending}>
        {warning ? 'Bloquear igualmente' : 'Bloquear este rato'}
      </Button>
      <p className="text-center text-xs text-zinc-500">Nadie podrá reservar online en ese hueco. Para vacaciones de varios días usa Ausencias.</p>
    </div>
  )
}
