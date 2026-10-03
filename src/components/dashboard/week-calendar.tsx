'use client'

import { useState, useRef, useEffect } from 'react'
import { format, addDays, startOfWeek, isSameDay, parseISO, isToday, getDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, CalendarDays, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { formatPrice, formatTime, inAppTz } from '@/lib/utils'
import { AppointmentActions } from './appointment-actions'
import { NewAppointmentModal } from './new-appointment-modal'
import type { AppointmentStatus } from '@/types/database'

// ── Grid constants ──────────────────────────────────────────
const HOUR_START  = 8    // 08:00
const HOUR_END    = 21   // 21:00
const TOTAL_HOURS = HOUR_END - HOUR_START
const PX_PER_HOUR = 64  // pixels per hour
const PX_PER_MIN  = PX_PER_HOUR / 60

const HOURS = Array.from({ length: TOTAL_HOURS }, (_, i) => HOUR_START + i)

// ── Employee colours ────────────────────────────────────────
const COLORS = [
  { bg: 'bg-blue-100',   border: 'border-blue-300',   text: 'text-blue-800',   dot: 'bg-blue-400'   },
  { bg: 'bg-violet-100', border: 'border-violet-300', text: 'text-violet-800', dot: 'bg-violet-400' },
  { bg: 'bg-emerald-100',border: 'border-emerald-300',text: 'text-emerald-800',dot: 'bg-emerald-400'},
  { bg: 'bg-amber-100',  border: 'border-amber-300',  text: 'text-amber-800',  dot: 'bg-amber-400'  },
  { bg: 'bg-rose-100',   border: 'border-rose-300',   text: 'text-rose-800',   dot: 'bg-rose-400'   },
  { bg: 'bg-cyan-100',   border: 'border-cyan-300',   text: 'text-cyan-800',   dot: 'bg-cyan-400'   },
]

// ── Types ───────────────────────────────────────────────────
interface Employee {
  id: string
  name: string
  avatar_url: string | null
  employee_services: { service_id: string }[]
}

interface Appointment {
  id: string
  start_time: string
  end_time: string
  status: string
  price: number
  employees: { id: string; name: string; avatar_url: string | null } | { id: string; name: string; avatar_url: string | null }[] | null
  services: { name: string } | { name: string }[] | null
  customers: { name: string } | { name: string }[] | null
}

interface Service  { id: string; name: string; duration_minutes: number; price: number }
interface Customer { id: string; name: string; phone: string | null; email: string | null }

interface Props {
  appointments: Appointment[]
  employees: Employee[]
  services: Service[]
  customers: Customer[]
  businessId: string
  /** Initial desktop view. Mobile is always one day at a time. */
  defaultView?: 'day' | 'week'
}

// ── Helpers ─────────────────────────────────────────────────
function getEmp(apt: Appointment) {
  return (Array.isArray(apt.employees) ? apt.employees[0] : apt.employees) as { id: string; name: string; avatar_url: string | null } | null
}
function getSvc(apt: Appointment) {
  return ((Array.isArray(apt.services) ? apt.services[0] : apt.services) as { name: string } | null)?.name ?? ''
}
function getCust(apt: Appointment) {
  return ((Array.isArray(apt.customers) ? apt.customers[0] : apt.customers) as { name: string } | null)?.name ?? 'Cliente'
}

function aptTop(startISO: string): number {
  const d = parseISO(startISO, { in: inAppTz })
  const minutes = d.getHours() * 60 + d.getMinutes() - HOUR_START * 60
  return Math.max(0, minutes * PX_PER_MIN)
}
function aptHeight(startISO: string, endISO: string): number {
  const diff = (new Date(endISO).getTime() - new Date(startISO).getTime()) / 60000
  return Math.max(24, diff * PX_PER_MIN)
}

// ── Component ────────────────────────────────────────────────
interface NewAptState { date: string; time: string; employeeId?: string }

export function WeekCalendar({ appointments, employees, services, customers, businessId, defaultView = 'week' }: Props) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [view, setView] = useState<'day' | 'week'>(defaultView)
  const dayMode = view === 'day'
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null)
  const [newApt, setNewApt] = useState<NewAptState | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  const weekStart = addDays(startOfWeek(new Date(), { weekStartsOn: 1, in: inAppTz }), weekOffset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  // Position of today inside its own Monday-first week (0 = lunes).
  const todayIdx = (getDay(new Date(), { in: inAppTz }) + 6) % 7
  // Mobile shows a single day; desktop shows the whole week.
  const [dayIdx, setDayIdx] = useState(todayIdx)
  const goToWeek = (offset: number) => {
    setWeekOffset(offset)
    setDayIdx(offset === 0 ? todayIdx : 0)
  }
  const isDesktop = () => window.matchMedia('(min-width: 640px)').matches
  // Mobile arrows move one day (rolling over to the next/previous week); desktop moves a week.
  const goPrev = () => {
    if (!dayMode && isDesktop()) return goToWeek(weekOffset - 1)
    if (dayIdx > 0) return setDayIdx(dayIdx - 1)
    setWeekOffset(weekOffset - 1)
    setDayIdx(6)
  }
  const goNext = () => {
    if (!dayMode && isDesktop()) return goToWeek(weekOffset + 1)
    if (dayIdx < 6) return setDayIdx(dayIdx + 1)
    setWeekOffset(weekOffset + 1)
    setDayIdx(0)
  }
  const showTodayMobile = weekOffset !== 0 || dayIdx !== todayIdx
  const showTodayDesktop = dayMode ? showTodayMobile : weekOffset !== 0

  const colorMap = new Map(employees.map((e, i) => [e.id, COLORS[i % COLORS.length]]))

  // Scroll to 08:00 on mount
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [weekOffset])

  const weekLabel = (() => {
    const from = format(weekStart, "d 'de' MMMM", { locale: es })
    const to   = format(addDays(weekStart, 6), "d 'de' MMMM", { locale: es })
    return `${from} – ${to}`
  })()

  return (
    <div className="flex flex-col gap-0 rounded-2xl border border-zinc-100 bg-white shadow-sm overflow-hidden">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-3 py-3 sm:px-4">
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
          <button
            onClick={goPrev}
            aria-label="Anterior"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="flex-1 text-center text-sm font-semibold capitalize text-zinc-900 sm:min-w-[220px] sm:flex-none">
            <span className={dayMode ? '' : 'sm:hidden'}>{format(days[dayIdx], "EEEE d 'de' MMMM", { locale: es })}</span>
            {!dayMode && <span className="hidden sm:inline">{weekLabel}</span>}
          </span>
          <button
            onClick={goNext}
            aria-label="Siguiente"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {(showTodayMobile || showTodayDesktop) && (
            <button
              onClick={() => goToWeek(0)}
              className={`ml-1 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition-colors ${
                showTodayMobile ? 'flex' : 'hidden'
              } ${showTodayDesktop ? 'sm:flex' : 'sm:hidden'}`}
            >
              <CalendarDays className="h-3 w-3" />
              Hoy
            </button>
          )}
          <button
            onClick={() => setNewApt({
              date: format(!dayMode && isDesktop() && weekOffset === 0 ? new Date() : days[dayIdx], 'yyyy-MM-dd', { in: inAppTz }),
              time: '09:00',
            })}
            className="flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 transition-colors sm:ml-2"
          >
            <Plus className="h-3 w-3" />
            Nueva cita
          </button>

          {/* Day / week toggle (desktop) */}
          <div className="ml-1 hidden items-center rounded-lg bg-zinc-100 p-0.5 sm:flex">
            {(['day', 'week'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  view === v ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {v === 'day' ? 'Día' : 'Semana'}
              </button>
            ))}
          </div>
        </div>

        {/* Employee legend */}
        <div className="hidden sm:flex items-center gap-2 flex-wrap justify-end">
          {employees.map((emp, i) => {
            const c = COLORS[i % COLORS.length]
            return (
              <div key={emp.id} className="flex items-center gap-1.5 text-xs text-zinc-600">
                <span className={`h-2 w-2 rounded-full ${c.dot}`} />
                {emp.name}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Mobile day picker ── */}
      <div className={`grid grid-cols-7 gap-1 border-b border-zinc-100 px-2 py-2 ${dayMode ? 'sm:mx-auto sm:w-full sm:max-w-2xl' : 'sm:hidden'}`}>
        {days.map((day, i) => {
          const selected = i === dayIdx
          const count = appointments.filter((apt) =>
            apt.status !== 'cancelled' && isSameDay(parseISO(apt.start_time), day, { in: inAppTz })
          ).length
          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => setDayIdx(i)}
              className={`flex flex-col items-center rounded-xl py-1.5 transition-colors ${
                selected ? 'bg-zinc-900 text-white' : isToday(day, { in: inAppTz }) ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-500'
              }`}
            >
              <span className="text-[10px] font-medium uppercase">{format(day, 'EEEEEE', { locale: es })}</span>
              <span className="text-sm font-bold leading-tight">{format(day, 'd')}</span>
              <span className={`mt-0.5 h-1 w-1 rounded-full ${count > 0 ? (selected ? 'bg-white' : 'bg-zinc-900') : 'bg-transparent'}`} />
            </button>
          )
        })}
      </div>

      {/* ── Grid ── */}
      <div className="overflow-x-auto">
        <div className={dayMode ? '' : 'sm:min-w-[640px]'}>
          {/* Day headers (desktop) */}
          <div className={`hidden border-b border-zinc-100 ${dayMode ? '' : 'sm:grid'}`} style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
            <div className="py-3" /> {/* time gutter */}
            {days.map((day) => (
              <div key={day.toISOString()} className="py-3 text-center border-l border-zinc-100 first:border-l-0">
                <p className="text-xs font-medium text-zinc-400 uppercase tracking-wide">
                  {format(day, 'EEE', { locale: es })}
                </p>
                <p className={`mt-0.5 text-sm font-bold ${isToday(day, { in: inAppTz }) ? 'text-zinc-900' : 'text-zinc-500'}`}>
                  {format(day, 'd')}
                  {isToday(day, { in: inAppTz }) && (
                    <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-zinc-900 align-middle" />
                  )}
                </p>
              </div>
            ))}
          </div>

          {/* Scrollable time grid */}
          <div
            ref={scrollRef}
            className="overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 300px)' }}
          >
            <div
              className={`relative grid grid-cols-[52px_1fr] ${dayMode ? '' : 'sm:grid-cols-[52px_repeat(7,1fr)]'}`}
              style={{ height: `${TOTAL_HOURS * PX_PER_HOUR}px` }}
            >

              {/* Time labels column */}
              <div className="relative select-none">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="absolute right-2 text-[10px] text-zinc-400 leading-none"
                    style={{ top: (h - HOUR_START) * PX_PER_HOUR - 6 }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {days.map((day, i) => {
                const dayApts = appointments.filter((apt) =>
                  isSameDay(parseISO(apt.start_time), day, { in: inAppTz })
                )

                const handleColumnClick = (e: React.MouseEvent<HTMLDivElement>) => {
                  // Ignore clicks on appointment cards
                  if ((e.target as HTMLElement).closest('button[data-apt]')) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const y = e.clientY - rect.top
                  const totalMinutes = (y / PX_PER_MIN) + HOUR_START * 60
                  const snapped = Math.round(totalMinutes / 30) * 30
                  const h = Math.floor(snapped / 60)
                  const m = snapped % 60
                  const time = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`
                  setNewApt({ date: format(day, 'yyyy-MM-dd'), time })
                }

                return (
                  <div
                    key={day.toISOString()}
                    className={`relative border-l border-zinc-100 cursor-crosshair ${i === dayIdx ? '' : dayMode ? 'hidden' : 'hidden sm:block'}`}
                    onClick={handleColumnClick}
                  >
                    {/* Hour grid lines */}
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="absolute inset-x-0 border-t border-zinc-100"
                        style={{ top: (h - HOUR_START) * PX_PER_HOUR }}
                      />
                    ))}
                    {/* Half-hour dashed lines */}
                    {HOURS.map((h) => (
                      <div
                        key={`${h}-half`}
                        className="absolute inset-x-0 border-t border-dashed border-zinc-50"
                        style={{ top: (h - HOUR_START) * PX_PER_HOUR + PX_PER_HOUR / 2 }}
                      />
                    ))}

                    {/* Today highlight */}
                    {isToday(day, { in: inAppTz }) && (
                      <div className="absolute inset-0 bg-zinc-50/60 pointer-events-none" />
                    )}

                    {/* Appointments */}
                    {dayApts.map((apt) => {
                      const emp = getEmp(apt)
                      const color = emp ? (colorMap.get(emp.id) ?? COLORS[0]) : COLORS[0]
                      const top = aptTop(apt.start_time)
                      const height = aptHeight(apt.start_time, apt.end_time)
                      const isCancelled = apt.status === 'cancelled'

                      return (
                        <button
                          key={apt.id}
                          data-apt="true"
                          onClick={(e) => { e.stopPropagation(); setSelectedApt(apt) }}
                          className={`
                            absolute inset-x-1 rounded-lg border px-2 py-1 text-left
                            transition-all hover:brightness-95 hover:shadow-sm active:scale-[0.98]
                            ${color.bg} ${color.border} ${color.text}
                            ${isCancelled ? 'opacity-50' : ''}
                          `}
                          style={{ top: top + 1, height: height - 2 }}
                        >
                          <p className="text-[11px] font-bold leading-tight truncate">
                            {getCust(apt)}
                          </p>
                          {height > 36 && (
                            <p className="text-[10px] leading-tight truncate opacity-75 mt-0.5">
                              {getSvc(apt)}
                            </p>
                          )}
                          {height > 52 && (
                            <p className="text-[10px] leading-tight opacity-60 mt-0.5">
                              {formatTime(apt.start_time)} – {formatTime(apt.end_time)}
                            </p>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── New appointment modal ── */}
      {newApt && (
        <NewAppointmentModal
          open
          onClose={() => setNewApt(null)}
          onCreated={() => { setNewApt(null); router.refresh() }}
          businessId={businessId}
          employees={employees}
          services={services}
          customers={customers}
          prefillDate={newApt.date}
          prefillTime={newApt.time}
          prefillEmployeeId={newApt.employeeId}
        />
      )}

      {/* ── Detail modal ── */}
      {selectedApt && (
        <Modal open onClose={() => setSelectedApt(null)} title="Detalle de cita" size="sm">
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Avatar
                src={getEmp(selectedApt)?.avatar_url ?? null}
                name={getEmp(selectedApt)?.name ?? '?'}
                size="md"
              />
              <div>
                <p className="font-semibold text-zinc-900">{getCust(selectedApt)}</p>
                <p className="text-zinc-500">{getSvc(selectedApt)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-50 p-3">
              <div>
                <p className="text-xs text-zinc-400">Profesional</p>
                <p className="font-medium text-zinc-900">{getEmp(selectedApt)?.name ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Precio</p>
                <p className="font-semibold text-zinc-900">{formatPrice(selectedApt.price)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Inicio</p>
                <p className="font-medium text-zinc-900">{formatTime(selectedApt.start_time)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">Fin</p>
                <p className="font-medium text-zinc-900">{formatTime(selectedApt.end_time)}</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <StatusBadge status={selectedApt.status as AppointmentStatus} />
              <AppointmentActions
                appointmentId={selectedApt.id}
                currentStatus={selectedApt.status as AppointmentStatus}
              />
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
