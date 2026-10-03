import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, addMinutes, parseISO, startOfDay, endOfDay, eachMinuteOfInterval } from 'date-fns'
import { es } from 'date-fns/locale'
import { tz, TZDate } from '@date-fns/tz'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

/** Only allows same-site paths ("/x"), never "//host", "/\\host" or absolute URLs. */
export function safeRedirectPath(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null
  return path
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100)
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}min` : `${h}h`
}

// Servers (Netlify/Supabase) run in UTC; all wall-clock logic must use the
// business timezone explicitly instead of the process timezone.
export const APP_TIMEZONE = 'Europe/Madrid'
export const inAppTz = tz(APP_TIMEZONE)

export function formatDate(date: string | Date, fmt = 'PPP', timeZone: string = APP_TIMEZONE): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, fmt, { locale: es, in: tz(timeZone) })
}

/** Builds the instant for a wall-clock date ('yyyy-MM-dd') and time ('HH:mm') in the given zone. */
export function zonedDateTime(date: string, time: string, timeZone: string = APP_TIMEZONE): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new TZDate(y, m - 1, d, h, min, timeZone)
}

export function formatTime(date: string | Date, timeZone: string = APP_TIMEZONE): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'HH:mm', { in: tz(timeZone) })
}

export function generateTimeSlots(
  startTime: string,
  endTime: string,
  intervalMinutes: number,
  date: Date = new Date()
): Date[] {
  const [startH, startM] = startTime.split(':').map(Number)
  const [endH, endM] = endTime.split(':').map(Number)

  const start = new Date(date)
  start.setHours(startH, startM, 0, 0)

  const end = new Date(date)
  end.setHours(endH, endM, 0, 0)

  if (start >= end) return []

  return eachMinuteOfInterval({ start, end: addMinutes(end, -intervalMinutes) }, { step: intervalMinutes })
}

export function isSlotAvailable(
  slotStart: Date,
  slotEnd: Date,
  appointments: { start_time: string; end_time: string }[],
  blockedTimes: { start_time: string; end_time: string }[]
): boolean {
  const conflicts = [...appointments, ...blockedTimes]

  return !conflicts.some(({ start_time, end_time }) => {
    const existingStart = parseISO(start_time)
    const existingEnd = parseISO(end_time)
    return slotStart < existingEnd && slotEnd > existingStart
  })
}

export function getDayName(dayOfWeek: number): string {
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
  return days[dayOfWeek] ?? ''
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}
