'use client'

import { useState, useRef, useEffect, useTransition } from 'react'
import { createClient } from '@/lib/supabase/client'
import { format, addDays, startOfWeek, isSameDay, parseISO, isToday, getDay, getHours, getMinutes } from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, CalendarDays, CalendarSearch, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Modal } from '@/components/ui/modal'
import { Avatar } from '@/components/ui/avatar'
import { StatusBadge } from '@/components/ui/badge'
import { CustomerConfirmed } from './customer-confirmed'
import { LoyaltyBadge } from './loyalty-badge'
import { formatPrice, formatTime, inAppTz, zonedDateTime } from '@/lib/utils'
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
  customers: { id?: string; name: string } | { id?: string; name: string }[] | null
}

interface Service  { id: string; name: string; duration_minutes: number; price: number }
interface Customer { id: string; name: string; phone: string | null; email: string | null }

interface Props {
  /** Monday of the loaded week ('yyyy-MM-dd'); the server loads only that week. */
  weekStart: string
  /** Day selected in day/mobile view ('yyyy-MM-dd'), inside that week. */
  selectedDate: string
  appointments: Appointment[]
  employees: Employee[]
  services: Service[]
  customers: Customer[]
  businessId: string
  /** Initial desktop view. Mobile is always one day at a time. */
  defaultView?: 'day' | 'week' | 'team'
  /** Absences (vacations, breaks) shown as hatched bands. */
  blocks?: { id: string; employee_id: string | null; start_time: string; end_time: string; reason: string | null }[]
  /** Appointments the customer confirmed from the reminder. */
  customerConfirmedIds?: string[]
  /** Owner (vs. staff): can block the whole business and anyone's agenda. */
  canManageBusiness?: boolean
  /** Staff: their own professional id (they can only remove their own blocks). */
  ownEmployeeId?: string | null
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

const dayKey = (d: Date) => format(d, 'yyyy-MM-dd', { in: inAppTz })
/** Monday-first position of a 'yyyy-MM-dd' inside its week (0 = lunes). */
const weekdayIdx = (date: string) => (getDay(zonedDateTime(date, '12:00'), { in: inAppTz }) + 6) % 7
const mondayOf = (date: string) => dayKey(startOfWeek(zonedDateTime(date, '12:00'), { weekStartsOn: 1, in: inAppTz }))

export function WeekCalendar({ weekStart: weekStartKey, selectedDate, appointments, employees, services, customers, businessId, defaultView = 'week', blocks = [], customerConfirmedIds = [], canManageBusiness = true, ownEmployeeId = null }: Props) {
  const [view, setView] = useState<'day' | 'week' | 'team'>(defaultView)
  // "Equipo": one day, one column per professional.
  const teamMode = view === 'team' && employees.length > 1
  const dayMode = view === 'day' || teamMode

  // Current time for the red "now" line (client only, refreshed every minute).
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 60_000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [])
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null)
  const [newApt, setNewApt] = useState<NewAptState | null>(null)
  const [selectedBlock, setSelectedBlock] = useState<NonNullable<Props['blocks']>[number] | null>(null)
  const [removingBlock, startRemovingBlock] = useTransition()
  const canRemoveBlock = (b: { employee_id: string | null }) => canManageBusiness || (!!b.employee_id && b.employee_id === ownEmployeeId)
  const removeBlock = (id: string) => startRemovingBlock(async () => {
    const { error } = await createClient().from('blocked_times').delete().eq('id', id)
    if (!error) {
      setSelectedBlock(null)
      router.refresh()
    }
  })
  const scrollRef = useRef<HTMLDivElement>(null)
  const dateInputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [loading, startLoading] = useTransition()

  const weekStart = zonedDateTime(weekStartKey, '00:00')
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i, { in: inAppTz }))
  const todayKey = dayKey(new Date())
  const isCurrentWeek = mondayOf(todayKey) === weekStartKey

  // Mobile shows a single day; desktop shows the whole week. Follows the URL
  // (back/forward buttons) by resetting when the selected date prop changes.
  const [dayIdx, setDayIdx] = useState(() => weekdayIdx(selectedDate))
  const [syncedDate, setSyncedDate] = useState(selectedDate)
  if (syncedDate !== selectedDate) {
    setSyncedDate(selectedDate)
    setDayIdx(weekdayIdx(selectedDate))
  }

  /** Shows that date: same week → instant; another week → loads it from the server. */
  const goToDate = (date: string) => {
    const url = `/dashboard/calendar?fecha=${date}`
    setDayIdx(weekdayIdx(date))
    if (mondayOf(date) === weekStartKey) {
      window.history.replaceState(null, '', url)
      return
    }
    startLoading(() => router.push(url, { scroll: false }))
  }

  const isDesktop = () => window.matchMedia('(min-width: 640px)').matches
  // Mobile arrows move one day (rolling over to the next/previous week); desktop moves a week.
  const step = (dir: 1 | -1) => {
    if (!dayMode && isDesktop()) {
      const monday = dayKey(addDays(weekStart, 7 * dir, { in: inAppTz }))
      return goToDate(mondayOf(todayKey) === monday ? todayKey : monday)
    }
    goToDate(dayKey(addDays(days[dayIdx], dir, { in: inAppTz })))
  }
  const goPrev = () => step(-1)
  const goNext = () => step(1)
  const showTodayMobile = !isCurrentWeek || dayKey(days[dayIdx]) !== todayKey
  const showTodayDesktop = dayMode ? showTodayMobile : !isCurrentWeek

  const colorMap = new Map(employees.map((e, i) => [e.id, COLORS[i % COLORS.length]]))

  // Minutes from the top of the grid to "now" (null outside visible hours).
  const nowOffset = (() => {
    if (now === null) return null
    const d = new Date(now)
    const minutes = getHours(d, { in: inAppTz }) * 60 + getMinutes(d, { in: inAppTz }) - HOUR_START * 60
    return minutes >= 0 && minutes <= TOTAL_HOURS * 60 ? minutes : null
  })()

  // This week: scroll so "now" and what comes next are in view; otherwise start at 08:00.
  const scrolledToNow = useRef(false)
  useEffect(() => {
    if (!scrollRef.current) return
    if (isCurrentWeek && nowOffset !== null) {
      if (scrolledToNow.current) return
      scrolledToNow.current = true
      scrollRef.current.scrollTop = Math.max(0, nowOffset * PX_PER_MIN - 90)
    } else {
      scrolledToNow.current = false
      scrollRef.current.scrollTop = 0
    }
  }, [weekStartKey, isCurrentWeek, nowOffset])

  // What each grid column shows: 7 days (week), the selected day (day / phone)
  // or one professional each for the selected day (team).
  const columns: { key: string; day: Date; employeeId?: string; className: string }[] = teamMode
    ? employees.map((e) => ({ key: e.id, day: days[dayIdx], employeeId: e.id, className: '' }))
    : days.map((day, i) => ({ key: day.toISOString(), day, className: i === dayIdx ? '' : dayMode ? 'hidden' : 'hidden sm:block' }))
  const gridColumns = `52px repeat(${columns.length}, minmax(140px, 1fr))`
  // The red dot goes on the first visible "today" column only.
  const firstTodayColumn = columns.findIndex((c, i) =>
    isToday(c.day, { in: inAppTz }) && (teamMode || !dayMode || i === dayIdx))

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
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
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
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {(showTodayMobile || showTodayDesktop) && (
            <button
              onClick={() => goToDate(todayKey)}
              className={`ml-1 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition-colors ${
                showTodayMobile ? 'flex' : 'hidden'
              } ${showTodayDesktop ? 'sm:flex' : 'sm:hidden'}`}
            >
              <CalendarDays className="h-3 w-3" />
              Hoy
            </button>
          )}
          <label
            className="relative ml-0.5 flex cursor-pointer items-center rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            title="Ir a una fecha"
          >
            <CalendarSearch className="h-4 w-4" />
            <span className="sr-only">Ir a una fecha</span>
            <input
              ref={dateInputRef}
              type="date"
              value={dayKey(days[dayIdx])}
              onClick={() => { try { dateInputRef.current?.showPicker() } catch { /* not supported: native picker opens anyway */ } }}
              onChange={(e) => { if (e.target.value) goToDate(e.target.value) }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <button
            onClick={() => setNewApt({
              date: !dayMode && isDesktop() && isCurrentWeek ? todayKey : dayKey(days[dayIdx]),
              time: '09:00',
            })}
            className="flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 transition-colors sm:ml-2"
          >
            <Plus className="h-3 w-3" />
            Nueva cita
          </button>

          {/* Día / Semana / Equipo */}
          <div className="ml-1 flex items-center rounded-lg bg-zinc-100 p-0.5">
            {([['day', 'Día'], ['week', 'Semana'], ['team', 'Equipo']] as const)
              .filter(([v]) => v !== 'team' || employees.length > 1)
              .map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${v === 'week' ? 'hidden sm:block' : ''} ${
                    view === v
                      ? 'bg-white text-zinc-900 shadow-sm'
                      // Phones always show one day: "Semana" acts as "Día" there.
                      : v === 'day' && view === 'week'
                        ? 'text-zinc-500 max-sm:bg-white max-sm:text-zinc-900 max-sm:shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {label}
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
              onClick={() => goToDate(dayKey(day))}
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
      <div className={`overflow-x-auto transition-opacity ${loading ? 'pointer-events-none opacity-50' : ''}`} aria-busy={loading}>
        <div
          className={dayMode ? '' : 'sm:min-w-[640px]'}
          // Team view: header and grid scroll sideways together.
          style={teamMode ? { minWidth: 52 + columns.length * 140 } : undefined}
        >
          {/* Column headers: days (week view) or professionals (team view) */}
          {teamMode ? (
            <div className="grid border-b border-zinc-100" style={{ gridTemplateColumns: gridColumns }}>
              <div className="py-2" />
              {employees.map((emp) => {
                const c = colorMap.get(emp.id) ?? COLORS[0]
                return (
                  <div key={emp.id} className="flex min-w-0 items-center justify-center gap-1.5 border-l border-zinc-100 px-2 py-2">
                    <Avatar src={emp.avatar_url} name={emp.name} size="sm" />
                    <span className="truncate text-xs font-semibold text-zinc-800">{emp.name}</span>
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.dot}`} />
                  </div>
                )
              })}
            </div>
          ) : (
            <div className={`hidden border-b border-zinc-100 ${dayMode ? '' : 'sm:grid'}`} style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
              <div className="py-3" /> {/* time gutter */}
              {days.map((day) => (
                <div key={day.toISOString()} className="py-3 text-center border-l border-zinc-100 first:border-l-0">
                  <p className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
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
          )}

          {/* Scrollable time grid */}
          <div
            ref={scrollRef}
            className="overflow-y-auto"
            style={{ maxHeight: 'calc(100dvh - 300px)' }}
          >
            <div
              className={teamMode ? 'relative grid' : `relative grid grid-cols-[52px_1fr] ${dayMode ? '' : 'sm:grid-cols-[52px_repeat(7,1fr)]'}`}
              style={{ height: `${TOTAL_HOURS * PX_PER_HOUR}px`, ...(teamMode ? { gridTemplateColumns: gridColumns } : {}) }}
            >

              {/* Time labels column */}
              <div className="relative select-none">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="absolute right-2 text-[10px] text-zinc-500 leading-none"
                    style={{ top: (h - HOUR_START) * PX_PER_HOUR - 6 }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
                {/* Current time label */}
                {nowOffset !== null && columns.some((c) => isToday(c.day, { in: inAppTz })) && (
                  <div
                    className="absolute right-1 z-[4] -translate-y-1/2 rounded bg-red-500 px-1 text-[10px] font-semibold leading-4 text-white tabular-nums"
                    style={{ top: nowOffset * PX_PER_MIN }}
                  >
                    {format(new Date(now!), 'HH:mm', { in: inAppTz })}
                  </div>
                )}
              </div>

              {columns.map((col, colIdx) => {
                const { day } = col
                const colApts = appointments.filter((apt) =>
                  isSameDay(parseISO(apt.start_time), day, { in: inAppTz }) &&
                  (!col.employeeId || getEmp(apt)?.id === col.employeeId)
                )
                const colBlocks = col.employeeId
                  ? blocks.filter((b) => !b.employee_id || b.employee_id === col.employeeId)
                  : blocks
                const showNow = nowOffset !== null && isToday(day, { in: inAppTz })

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
                  setNewApt({ date: format(day, 'yyyy-MM-dd'), time, employeeId: col.employeeId })
                }

                return (
                  <div
                    key={col.key}
                    className={`relative border-l border-zinc-100 cursor-crosshair ${col.className}`}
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

                    {/* Absences: clipped to this day's visible hours */}
                    {(() => {
                      const dayKey = format(day, 'yyyy-MM-dd')
                      const dayStart = zonedDateTime(dayKey, `${String(HOUR_START).padStart(2, '0')}:00`).getTime()
                      const dayEnd = zonedDateTime(dayKey, `${String(HOUR_END).padStart(2, '0')}:00`).getTime()
                      return colBlocks.map((b) => {
                        const s = Math.max(new Date(b.start_time).getTime(), dayStart)
                        const e = Math.min(new Date(b.end_time).getTime(), dayEnd)
                        if (e <= s) return null
                        const who = b.employee_id ? employees.find((x) => x.id === b.employee_id)?.name ?? 'Profesional' : 'Cerrado'
                        return (
                          <button
                            type="button"
                            key={b.id}
                            onClick={(ev) => { ev.stopPropagation(); setSelectedBlock(b) }}
                            className="absolute inset-x-0 z-[1] cursor-pointer overflow-hidden border-y border-zinc-200 px-1.5 py-1 text-left hover:brightness-95"
                            style={{
                              top: ((s - dayStart) / 60000) * PX_PER_MIN,
                              height: ((e - s) / 60000) * PX_PER_MIN,
                              backgroundColor: 'rgba(244,244,245,0.85)',
                              backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 6px, rgba(161,161,170,0.25) 6px 7px)',
                            }}
                            title={b.reason ?? undefined}
                          >
                            <p className="truncate text-[10px] font-semibold text-zinc-600">
                              {teamMode && b.employee_id ? (b.reason ?? 'Bloqueado') : <>{who}{b.reason ? ` · ${b.reason}` : ''}</>}
                            </p>
                          </button>
                        )
                      })
                    })()}

                    {/* Today highlight */}
                    {isToday(day, { in: inAppTz }) && !teamMode && (
                      <div className="absolute inset-0 bg-zinc-50/60 pointer-events-none" />
                    )}

                    {/* Appointments */}
                    {colApts.map((apt) => {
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
                            absolute inset-x-1 z-[2] rounded-lg border px-2 py-1 text-left
                            transition-all hover:brightness-95 hover:shadow-sm active:scale-[0.98]
                            ${color.bg} ${color.border} ${color.text}
                            ${isCancelled ? 'opacity-50' : ''}
                          `}
                          style={{ top: top + 1, height: height - 2 }}
                        >
                          <p className="text-[11px] font-bold leading-tight truncate">
                            {customerConfirmedIds.includes(apt.id) && <span title="Confirmada por el cliente">✓ </span>}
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

                    {/* Now line: what's happening and what comes next */}
                    {showNow && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-[3] h-0.5 -translate-y-1/2 bg-red-500"
                        style={{ top: nowOffset! * PX_PER_MIN }}
                        aria-hidden
                      >
                        {colIdx === firstTodayColumn && (
                          <span className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-red-500" />
                        )}
                      </div>
                    )}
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
          canBlockBusiness={canManageBusiness}
        />
      )}

      {/* ── Block detail ── */}
      {selectedBlock && (
        <Modal open onClose={() => setSelectedBlock(null)} title="Tiempo bloqueado" size="sm">
          <div className="space-y-4">
            <div className="rounded-xl bg-zinc-50 p-4 text-sm">
              <p className="font-semibold text-zinc-900">
                {selectedBlock.employee_id ? employees.find((x) => x.id === selectedBlock.employee_id)?.name ?? 'Profesional' : 'Todo el negocio'}
              </p>
              <p className="mt-0.5 capitalize text-zinc-600">
                {format(parseISO(selectedBlock.start_time, { in: inAppTz }), "EEEE d 'de' MMMM, HH:mm", { locale: es })}
                {' – '}
                {format(parseISO(selectedBlock.end_time, { in: inAppTz }), isSameDay(parseISO(selectedBlock.start_time), parseISO(selectedBlock.end_time), { in: inAppTz }) ? 'HH:mm' : "d 'de' MMMM, HH:mm", { locale: es })}
              </p>
              {selectedBlock.reason && <p className="mt-1 text-zinc-500">{selectedBlock.reason}</p>}
            </div>
            {canRemoveBlock(selectedBlock) ? (
              <button
                type="button"
                disabled={removingBlock}
                onClick={() => removeBlock(selectedBlock.id)}
                className="w-full rounded-xl bg-red-50 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
              >
                {removingBlock ? 'Quitando…' : 'Quitar bloqueo'}
              </button>
            ) : (
              <p className="text-center text-xs text-zinc-500">Solo el dueño del negocio puede quitar este bloqueo.</p>
            )}
          </div>
        </Modal>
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
                <p className="text-xs text-zinc-500">Profesional</p>
                <p className="font-medium text-zinc-900">{getEmp(selectedApt)?.name ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Precio</p>
                <p className="font-semibold text-zinc-900">{formatPrice(selectedApt.price)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Inicio</p>
                <p className="font-medium text-zinc-900">{formatTime(selectedApt.start_time)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Fin</p>
                <p className="font-medium text-zinc-900">{formatTime(selectedApt.end_time)}</p>
              </div>
            </div>

            {(() => {
              const c = Array.isArray(selectedApt.customers) ? selectedApt.customers[0] : selectedApt.customers
              return c?.id ? <LoyaltyBadge customerId={c.id} appointmentId={selectedApt.id} /> : null
            })()}

            <div className="flex items-center justify-between">
              <span className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={selectedApt.status as AppointmentStatus} />
                {customerConfirmedIds.includes(selectedApt.id) && <CustomerConfirmed />}
              </span>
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
