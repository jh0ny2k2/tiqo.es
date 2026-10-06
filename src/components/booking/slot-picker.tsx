'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, addDays, startOfDay, isSameDay, isToday } from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn, formatTime, inAppTz } from '@/lib/utils'

interface EmployeeHour {
  day_of_week: number
  start_time: string
  end_time: string
  is_day_off: boolean
}

interface Props {
  employeeId: string
  serviceId: string
  durationMinutes: number
  employeeHours: EmployeeHour[]
  businessHours?: { day_of_week: number; is_closed: boolean }[]
  /** When moving an existing appointment: its own slot counts as free. */
  rescheduleAppointmentId?: string
  title?: string
  onSelectSlot: (date: Date, slotTime: string) => void
}

function generateDays(from: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, i) => addDays(from, i))
}

export function SlotPicker({ employeeId, serviceId, durationMinutes, employeeHours, businessHours = [], rescheduleAppointmentId, title = 'Elige fecha y hora', onSelectSlot }: Props) {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [weekStart, setWeekStart] = useState<Date>(startOfDay(new Date(), { in: inAppTz }))
  const [slots, setSlots] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const days = generateDays(weekStart, 7)

  const isWorkDay = useCallback(
    (date: Date) => {
      const dow = date.getDay()
      // Own schedule wins; otherwise the employee follows the business hours.
      const own = employeeHours.find((h) => h.day_of_week === dow)
      if (own) return !own.is_day_off
      const biz = businessHours.find((h) => h.day_of_week === dow)
      return businessHours.length === 0 || (biz ? !biz.is_closed : false)
    },
    [employeeHours, businessHours]
  )

  const fetchSlots = useCallback(
    async (date: Date) => {
      setLoading(true)
      setError(null)
      setSlots([])

      try {
        const supabase = createClient()
        const dateStr = format(date, 'yyyy-MM-dd')

        const { data, error: rpcError } = rescheduleAppointmentId
          ? await supabase.rpc('get_reschedule_slots', { p_appointment_id: rescheduleAppointmentId, p_date: dateStr })
          : await supabase.rpc('get_available_slots', {
              p_employee_id: employeeId,
              p_service_id: serviceId,
              p_date: dateStr,
            })

        if (rpcError) throw rpcError

        setSlots((data ?? []).map((row: { slot_time: string }) => row.slot_time))
      } catch {
        setError('No pudimos cargar los horarios. Inténtalo de nuevo.')
      } finally {
        setLoading(false)
      }
    },
    [employeeId, serviceId, rescheduleAppointmentId]
  )

  useEffect(() => {
    if (selectedDate) fetchSlots(selectedDate)
  }, [selectedDate, fetchSlots])

  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-zinc-900">{title}</h2>

      {/* Week navigation */}
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => {
            const prev = addDays(weekStart, -7)
            if (prev >= startOfDay(new Date(), { in: inAppTz })) setWeekStart(prev)
          }}
          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors disabled:opacity-30"
          disabled={weekStart <= startOfDay(new Date(), { in: inAppTz })}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm font-medium text-zinc-600 capitalize">
          {format(weekStart, 'MMMM yyyy', { locale: es })}
        </span>
        <button
          onClick={() => setWeekStart(addDays(weekStart, 7))}
          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Day selector */}
      <div className="mb-5 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const workDay = isWorkDay(day)
          const isSelected = selectedDate ? isSameDay(day, selectedDate, { in: inAppTz }) : false
          const isPast = day < startOfDay(new Date(), { in: inAppTz })

          return (
            <button
              key={day.toISOString()}
              onClick={() => {
                if (!isPast && workDay) setSelectedDate(day)
              }}
              disabled={isPast || !workDay}
              className={cn(
                'flex flex-col items-center rounded-xl py-2.5 text-center transition-colors',
                isSelected
                  ? 'bg-zinc-900 text-white'
                  : workDay && !isPast
                  ? 'hover:bg-zinc-100 text-zinc-700'
                  : 'text-zinc-300 cursor-not-allowed',
                isToday(day, { in: inAppTz }) && !isSelected && 'ring-1 ring-zinc-900'
              )}
            >
              <span className="text-xs font-medium uppercase">
                {format(day, 'EEE', { locale: es }).slice(0, 2)}
              </span>
              <span className="text-base font-bold">{format(day, 'd')}</span>
            </button>
          )
        })}
      </div>

      {/* Slots */}
      {!selectedDate && (
        <div className="rounded-2xl bg-zinc-50 py-12 text-center">
          <p className="text-sm text-zinc-500">Selecciona un día para ver los horarios disponibles</p>
        </div>
      )}

      {selectedDate && loading && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 rounded-xl" />
          ))}
        </div>
      )}

      {selectedDate && !loading && error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</div>
      )}

      {selectedDate && !loading && !error && slots.length === 0 && (
        <div className="rounded-2xl bg-zinc-50 py-12 text-center">
          <p className="font-medium text-zinc-600">Sin disponibilidad</p>
          <p className="mt-1 text-sm text-zinc-500">Prueba con otro día</p>
        </div>
      )}

      {selectedDate && !loading && slots.length > 0 && (
        <div>
          <p className="mb-3 text-sm text-zinc-500">
            <span className="font-medium text-zinc-900">{slots.length} horarios</span> disponibles el{' '}
            <span className="capitalize">{format(selectedDate, 'EEEE d', { locale: es })}</span>
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((slot) => {
              const time = new Date(slot)
              return (
                <button
                  key={slot}
                  onClick={() => onSelectSlot(selectedDate, slot)}
                  className="rounded-xl border border-zinc-200 bg-white py-2.5 text-center text-sm font-medium text-zinc-900 transition-all hover:border-zinc-900 hover:bg-zinc-900 hover:text-white active:scale-95"
                >
                  {formatTime(time)}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
