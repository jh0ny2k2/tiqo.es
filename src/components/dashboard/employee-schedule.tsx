'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, Coffee, Store } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { cn, getDayName } from '@/lib/utils'
import type { BusinessHour, EmployeeHour } from '@/types/database'

type ScheduleHour = Pick<EmployeeHour, 'day_of_week' | 'start_time' | 'end_time' | 'is_day_off' | 'break_start' | 'break_end'>

interface Props {
  employeeId: string
  employeeName: string
  hours: ScheduleHour[]
  businessHours: Pick<BusinessHour, 'day_of_week' | 'open_time' | 'close_time' | 'is_closed'>[]
}

interface DayEntry {
  day_of_week: number
  works: boolean
  start: string
  end: string
  hasBreak: boolean
  breakStart: string
  breakEnd: string
}

// Monday first, like the rest of the dashboard.
const WEEK = [1, 2, 3, 4, 5, 6, 0]
const SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const hm = (t: string | null | undefined) => (t ?? '').slice(0, 5)
const timeField = 'w-[5.75rem] rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400'

/** One-line summary for the employee card, e.g. "L–V 16:00–21:00 · S 10:00–14:00". */
export function scheduleSummary(hours: ScheduleHour[]): string {
  if (hours.length === 0) return 'Igual que el local'
  const groups: { days: number[]; label: string }[] = []
  for (const dow of WEEK) {
    const h = hours.find((x) => x.day_of_week === dow)
    if (!h || h.is_day_off) continue
    const label = `${hm(h.start_time)}–${hm(h.end_time)}`
    const last = groups[groups.length - 1]
    const prevDow = last ? last.days[last.days.length - 1] : null
    const consecutive = prevDow !== null && WEEK.indexOf(dow) === WEEK.indexOf(prevDow) + 1
    if (last && last.label === label && consecutive) last.days.push(dow)
    else groups.push({ days: [dow], label })
  }
  if (groups.length === 0) return 'No trabaja ningún día'
  return groups
    .map((g) => {
      const days = g.days.length > 2
        ? `${SHORT[g.days[0]]}–${SHORT[g.days[g.days.length - 1]]}`
        : g.days.map((d) => SHORT[d]).join(', ')
      return `${days} ${g.label}`
    })
    .join(' · ')
}

function initialEntries(hours: ScheduleHour[], businessHours: Props['businessHours']): DayEntry[] {
  return WEEK.map((dow) => {
    const own = hours.find((h) => h.day_of_week === dow)
    if (own) {
      return {
        day_of_week: dow,
        works: !own.is_day_off,
        start: hm(own.start_time),
        end: hm(own.end_time),
        hasBreak: Boolean(own.break_start),
        breakStart: hm(own.break_start) || '14:00',
        breakEnd: hm(own.break_end) || '15:00',
      }
    }
    // Start from the business schedule so the owner only tweaks the differences.
    const biz = businessHours.find((h) => h.day_of_week === dow)
    return {
      day_of_week: dow,
      works: biz ? !biz.is_closed : dow !== 0,
      start: hm(biz?.open_time) || '09:00',
      end: hm(biz?.close_time) || '19:00',
      hasBreak: false,
      breakStart: '14:00',
      breakEnd: '15:00',
    }
  })
}

export function EmployeeSchedule({ employeeId, employeeName, hours, businessHours }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(hours.length > 0)
  const [entries, setEntries] = useState<DayEntry[]>(() => initialEntries(hours, businessHours))
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const openModal = () => {
    setCustom(hours.length > 0)
    setEntries(initialEntries(hours, businessHours))
    setError(null)
    setOpen(true)
  }

  const update = (dow: number, patch: Partial<DayEntry>) =>
    setEntries((prev) => prev.map((e) => (e.day_of_week === dow ? { ...e, ...patch } : e)))

  const validate = (): string | null => {
    for (const e of entries) {
      if (!e.works) continue
      const day = getDayName(e.day_of_week)
      if (e.end <= e.start) return `${day}: la hora de salida tiene que ser posterior a la de entrada.`
      if (e.hasBreak) {
        if (e.breakEnd <= e.breakStart) return `${day}: el descanso tiene que terminar después de empezar.`
        if (e.breakStart <= e.start || e.breakEnd >= e.end) return `${day}: el descanso tiene que estar dentro de su horario.`
      }
    }
    return null
  }

  const save = () => startTransition(async () => {
    setError(null)
    const supabase = createClient()

    if (!custom) {
      const { error: delError } = await supabase.from('employee_hours').delete().eq('employee_id', employeeId)
      if (delError) return setError('No se pudo guardar. Inténtalo de nuevo.')
      setOpen(false)
      router.refresh()
      return
    }

    const invalid = validate()
    if (invalid) return setError(invalid)

    const rows = entries.map((e) => ({
      employee_id: employeeId,
      day_of_week: e.day_of_week as EmployeeHour['day_of_week'],
      start_time: e.start,
      end_time: e.end,
      is_day_off: !e.works,
      break_start: e.works && e.hasBreak ? e.breakStart : null,
      break_end: e.works && e.hasBreak ? e.breakEnd : null,
    }))
    const { error: upsertError } = await supabase
      .from('employee_hours')
      .upsert(rows, { onConflict: 'employee_id,day_of_week' })
    if (upsertError) return setError('No se pudo guardar. Inténtalo de nuevo.')

    setOpen(false)
    router.refresh()
  })

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="mt-4 flex w-full items-center gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50/60 px-3 py-2.5 text-left transition-colors hover:border-zinc-200 hover:bg-zinc-50"
      >
        <Clock className="h-4 w-4 shrink-0 text-zinc-500" />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Horario</span>
          <span className="block truncate text-sm text-zinc-700">{scheduleSummary(hours)}</span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-zinc-900">Cambiar</span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={`Horario de ${employeeName}`} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1">
            {([[false, 'Igual que el local'], [true, 'Horario propio']] as const).map(([value, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setCustom(value)}
                className={cn('rounded-lg py-2 text-sm font-medium transition-colors', custom === value ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500')}
              >
                {label}
              </button>
            ))}
          </div>

          {!custom ? (
            <div className="flex items-start gap-3 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-600">
              <Store className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
              <p>
                {employeeName} trabaja cuando abre el local. Si cambias el horario del negocio en
                Configuración, su agenda cambia también.
              </p>
            </div>
          ) : (
            <div className="max-h-[55vh] divide-y divide-zinc-50 overflow-y-auto rounded-xl border border-zinc-100">
              {entries.map((e) => (
                <div key={e.day_of_week} className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <label className="flex w-[6.5rem] shrink-0 cursor-pointer sm:w-28 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={e.works}
                        onChange={(ev) => update(e.day_of_week, { works: ev.target.checked })}
                        className="h-4 w-4 rounded border-zinc-300 accent-zinc-900"
                      />
                      <span className={cn('text-sm font-medium', e.works ? 'text-zinc-900' : 'text-zinc-500')}>
                        {getDayName(e.day_of_week)}
                      </span>
                    </label>

                    {e.works ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <input type="time" step={900} value={e.start} aria-label={`${getDayName(e.day_of_week)}: entrada`} onChange={(ev) => update(e.day_of_week, { start: ev.target.value })} className={timeField} />
                          <span className="text-zinc-400">–</span>
                          <input type="time" step={900} value={e.end} aria-label={`${getDayName(e.day_of_week)}: salida`} onChange={(ev) => update(e.day_of_week, { end: ev.target.value })} className={timeField} />
                        </div>
                        <button
                          type="button"
                          onClick={() => update(e.day_of_week, { hasBreak: !e.hasBreak })}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors',
                            e.hasBreak ? 'bg-amber-50 text-amber-800 hover:bg-amber-100' : 'text-zinc-500 hover:bg-zinc-100',
                          )}
                        >
                          <Coffee className="h-3.5 w-3.5" />
                          {e.hasBreak ? 'Quitar descanso' : 'Descanso'}
                        </button>
                      </>
                    ) : (
                      <span className="text-sm text-zinc-500">Libre</span>
                    )}
                  </div>

                  {e.works && e.hasBreak && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:pl-[7.75rem]">
                      <span className="text-xs text-zinc-500">Descanso de</span>
                      <input type="time" step={900} value={e.breakStart} aria-label={`${getDayName(e.day_of_week)}: inicio del descanso`} onChange={(ev) => update(e.day_of_week, { breakStart: ev.target.value })} className={timeField} />
                      <span className="text-xs text-zinc-500">a</span>
                      <input type="time" step={900} value={e.breakEnd} aria-label={`${getDayName(e.day_of_week)}: fin del descanso`} onChange={(ev) => update(e.day_of_week, { breakEnd: ev.target.value })} className={timeField} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {custom && (
            <p className="text-xs text-zinc-500">
              Solo se podrán reservar huecos dentro de este horario. Para vacaciones o un día suelto usa Ausencias.
            </p>
          )}

          {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="button" onClick={save} loading={pending}>Guardar horario</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
