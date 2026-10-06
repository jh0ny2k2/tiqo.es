'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { addDays } from 'date-fns'
import { CalendarOff, Trash2, AlertTriangle, Plus, Store, UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { cn, formatDate, formatTime, inAppTz, zonedDateTime } from '@/lib/utils'

export interface Absence {
  id: string
  employee_id: string | null
  start_time: string
  end_time: string
  reason: string | null
}

interface Props {
  businessId: string
  employees: { id: string; name: string }[]
  absences: Absence[]
}

const field = 'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none'
const todayStr = () => formatDate(new Date(), 'yyyy-MM-dd')

/** "Días completos" if it starts and ends at midnight in the business timezone. */
function isFullDays(a: Absence) {
  return formatTime(a.start_time) === '00:00' && formatTime(a.end_time) === '00:00'
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function describe(a: Absence): string {
  if (isFullDays(a)) {
    const lastDay = addDays(new Date(a.end_time), -1, { in: inAppTz })
    const from = formatDate(a.start_time, "EEEE d 'de' MMMM")
    const to = formatDate(lastDay, "EEEE d 'de' MMMM")
    return from === to ? `${from} · todo el día` : `Del ${from} al ${to}`
  }
  const sameDay = formatDate(a.start_time, 'yyyy-MM-dd') === formatDate(a.end_time, 'yyyy-MM-dd')
  return sameDay
    ? `${formatDate(a.start_time, "EEEE d 'de' MMMM")} · ${formatTime(a.start_time)} – ${formatTime(a.end_time)}`
    : `${formatDate(a.start_time, "d MMM, HH:mm")} – ${formatDate(a.end_time, "d MMM, HH:mm")}`
}

export function AbsenceManager({ businessId, employees, absences }: Props) {
  const router = useRouter()
  const [who, setWho] = useState('')
  const [mode, setMode] = useState<'days' | 'hours'>('days')
  const [from, setFrom] = useState(todayStr)
  const [to, setTo] = useState(todayStr)
  const [day, setDay] = useState(todayStr)
  const [startTime, setStartTime] = useState('14:00')
  const [endTime, setEndTime] = useState('15:00')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const employeeName = (id: string | null) => (id ? employees.find((e) => e.id === id)?.name ?? 'Profesional' : null)

  const save = () => startTransition(async () => {
    setError(null)
    setNotice(null)

    let start: Date
    let end: Date
    if (mode === 'days') {
      if (!from || !to) return setError('Elige las fechas.')
      start = zonedDateTime(from, '00:00')
      end = addDays(zonedDateTime(to, '00:00'), 1, { in: inAppTz })
    } else {
      if (!day) return setError('Elige el día.')
      start = zonedDateTime(day, startTime)
      end = zonedDateTime(day, endTime)
    }
    if (end <= start) return setError('El final tiene que ser posterior al inicio.')

    const supabase = createClient()

    // Existing bookings are NOT cancelled automatically: warn the owner.
    let overlapping = supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .in('status', ['pending', 'confirmed'])
      .lt('start_time', end.toISOString())
      .gt('end_time', start.toISOString())
    if (who) overlapping = overlapping.eq('employee_id', who)
    const { count } = await overlapping

    const { error: insertError } = await supabase.from('blocked_times').insert({
      business_id: businessId,
      employee_id: who || null,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      reason: reason.trim() || null,
    })
    if (insertError) return setError('No se pudo guardar la ausencia. Inténtalo de nuevo.')

    setReason('')
    setNotice(
      count && count > 0
        ? `Ausencia guardada. Ojo: ya tienes ${count} cita${count !== 1 ? 's' : ''} en ese periodo; no se cancelan solas. Revísalas en Citas.`
        : 'Ausencia guardada. Esos huecos ya no aparecen para reservar.',
    )
    router.refresh()
  })

  const remove = (id: string) => startTransition(async () => {
    await createClient().from('blocked_times').delete().eq('id', id)
    setConfirmDelete(null)
    router.refresh()
  })

  return (
    <div className="space-y-5">
      {/* Form */}
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <p className="mb-4 flex items-center gap-2 font-semibold text-zinc-900">
          <Plus className="h-4 w-4" /> Añadir ausencia
        </p>

        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-700">¿Quién no está?</span>
            <select value={who} onChange={(e) => setWho(e.target.value)} className={field}>
              <option value="">Todo el negocio (cerrado)</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1">
            {([['days', 'Días completos'], ['hours', 'Unas horas']] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn('rounded-lg py-2 text-sm font-medium transition-colors', mode === m ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500')}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === 'days' ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-zinc-700">Desde</span>
                <input type="date" value={from} min={todayStr()} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value) }} className={field} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-zinc-700">Hasta (incluido)</span>
                <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={field} />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <label className="col-span-3 block sm:col-span-1">
                <span className="mb-1.5 block text-sm font-medium text-zinc-700">Día</span>
                <input type="date" value={day} min={todayStr()} onChange={(e) => setDay(e.target.value)} className={field} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-zinc-700">Desde</span>
                <input type="time" step={900} value={startTime} onChange={(e) => setStartTime(e.target.value)} className={field} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-zinc-700">Hasta</span>
                <input type="time" step={900} value={endTime} onChange={(e) => setEndTime(e.target.value)} className={field} />
              </label>
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-zinc-700">Motivo <span className="font-normal text-zinc-500">(opcional, solo lo ves tú)</span></span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} placeholder="Vacaciones, festivo, médico…" className={field} />
          </label>

          {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
          {notice && (
            <p className={cn('flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm', notice.startsWith('Ausencia guardada. Ojo') ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')}>
              {notice.startsWith('Ausencia guardada. Ojo') && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              {notice}
            </p>
          )}

          <Button type="button" onClick={save} loading={pending}>Guardar ausencia</Button>
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl border border-zinc-100 bg-white shadow-sm">
        <p className="border-b border-zinc-50 px-5 py-4 font-semibold text-zinc-900">Próximas ausencias</p>
        {absences.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
            <CalendarOff className="h-7 w-7 text-zinc-300" />
            <p className="text-sm text-zinc-500">No tienes ninguna ausencia programada.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-50">
            {absences.map((a) => {
              const name = employeeName(a.employee_id)
              return (
                <div key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', name ? 'bg-zinc-100 text-zinc-600' : 'bg-zinc-900 text-white')}>
                    {name ? <UserRound className="h-4 w-4" /> : <Store className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-zinc-900">{capitalize(describe(a))}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {name ?? 'Todo el negocio cerrado'}{a.reason ? ` · ${a.reason}` : ''}
                    </p>
                  </div>
                  {confirmDelete === a.id ? (
                    <div className="flex shrink-0 gap-1.5">
                      <button type="button" disabled={pending} onClick={() => remove(a.id)} className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700">Quitar</button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100">No</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDelete(a.id)} aria-label="Quitar ausencia" className="shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
