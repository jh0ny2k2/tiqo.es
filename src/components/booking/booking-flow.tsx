'use client'

import { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatPrice, formatDuration, formatDate, formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { SlotPicker } from './slot-picker'
import { BookingConfirmation } from './booking-confirmation'
import { Check, Clock, ChevronRight, ChevronLeft, AlertCircle, CreditCard } from 'lucide-react'
import { startDepositCheckout, sendMyBookingConfirmation } from '@/app/negocio/[slug]/reservar/actions'
import type { Service, Employee } from '@/types/database'

interface EmployeeWithDetails extends Employee {
  employee_services: { service_id: string; duration_minutes?: number | null }[]
  employee_hours: {
    day_of_week: number
    start_time: string
    end_time: string
    is_day_off: boolean
  }[]
}

interface BusinessInfo {
  id: string
  name: string
  slug: string
  timezone: string
}

interface Props {
  business: BusinessInfo
  services: Service[]
  employees: EmployeeWithDetails[]
  initialServiceId?: string
  customerId: string
  depositAmount?: number
  /** Only used to grey out the days the business is closed. */
  businessHours?: { day_of_week: number; is_closed: boolean }[]
}

type Step = 'service' | 'employee' | 'datetime' | 'confirm' | 'success'

/** How long this service takes with this professional (they can set their own time). */
function durationWith(employee: EmployeeWithDetails | null, service: Service): number {
  return employee?.employee_services.find((es) => es.service_id === service.id)?.duration_minutes ?? service.duration_minutes
}

interface BookingState {
  service: Service | null
  employee: EmployeeWithDetails | null
  date: Date | null
  slotTime: string | null
}

const STEPS: Step[] = ['service', 'employee', 'datetime', 'confirm']

const stepLabels: Record<Step, string> = {
  service: 'Servicio',
  employee: 'Profesional',
  datetime: 'Fecha y hora',
  confirm: 'Confirmar',
  success: 'Listo',
}

export function BookingFlow({ business, services, employees, initialServiceId, customerId, depositAmount = 0, businessHours = [] }: Props) {
  const [step, setStep] = useState<Step>(initialServiceId ? 'employee' : 'service')
  const [booking, setBooking] = useState<BookingState>({
    service: services.find((s) => s.id === initialServiceId) ?? null,
    employee: null,
    date: null,
    slotTime: null,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdAppointment, setCreatedAppointment] = useState<string | null>(null)

  const currentStepIndex = STEPS.indexOf(step)
  const deposit = booking.service ? Math.min(depositAmount, booking.service.price) : 0

  const employeesForService = useCallback(
    (serviceId: string) => {
      return employees.filter((e) =>
        e.employee_services.some((es) => es.service_id === serviceId)
      )
    },
    [employees]
  )

  const goBack = () => {
    if (step === 'employee') setStep('service')
    else if (step === 'datetime') setStep('employee')
    else if (step === 'confirm') setStep('datetime')
  }

  const selectService = (service: Service) => {
    setBooking((prev) => ({ ...prev, service, employee: null, date: null, slotTime: null }))
    setStep('employee')
  }

  const selectEmployee = (employee: EmployeeWithDetails) => {
    setBooking((prev) => ({ ...prev, employee, date: null, slotTime: null }))
    setStep('datetime')
  }

  const selectSlot = (date: Date, slotTime: string) => {
    setBooking((prev) => ({ ...prev, date, slotTime }))
    setStep('confirm')
  }

  const confirmBooking = async () => {
    if (!booking.service || !booking.employee || !booking.date || !booking.slotTime) return
    setIsSubmitting(true)
    setError(null)

    try {
      const supabase = createClient()

      const startTime = new Date(booking.slotTime)
      const endTime = new Date(startTime.getTime() + durationWith(booking.employee, booking.service) * 60000)

      const { data, error: rpcError } = await supabase.rpc('create_appointment_safely', {
        p_business_id: business.id,
        p_employee_id: booking.employee.id,
        p_service_id: booking.service.id,
        p_customer_id: customerId,
        p_start_time: startTime.toISOString(),
        p_end_time: endTime.toISOString(),
        p_price: booking.service.price,
      })

      if (rpcError) {
        console.error('RPC error:', rpcError)
        if (rpcError.message.includes('SLOT_TAKEN')) {
          setError('Este horario ya no está disponible. Por favor, elige otro.')
        } else if (rpcError.message.includes('TOO_MANY')) {
          setError(rpcError.message.replace(/^.*TOO_MANY:\s*/, ''))
        } else if (rpcError.message.includes('BUSINESS_INACTIVE')) {
          setError('Este negocio no acepta reservas online ahora mismo.')
        } else {
          setError('No pudimos completar la reserva. Inténtalo de nuevo.')
        }
        setIsSubmitting(false)
        return
      }

      const created = data as { id: string; deposit_status?: string } | null
      if (created?.deposit_status === 'pending') {
        const result = await startDepositCheckout(created.id)
        if (result.url) {
          window.location.href = result.url
          return
        }
        setError(result.error ?? 'No se pudo iniciar el pago de la señal.')
        setIsSubmitting(false)
        return
      }

      if (created?.id) void sendMyBookingConfirmation(created.id).catch(() => {})
      setCreatedAppointment(created?.id ?? null)
      setStep('success')
    } catch {
      setError('Error inesperado. Inténtalo de nuevo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (step === 'success' && booking.service && booking.employee && booking.slotTime) {
    return (
      <BookingConfirmation
        businessName={business.name}
        businessSlug={business.slug}
        service={{ ...booking.service, duration_minutes: durationWith(booking.employee, booking.service) }}
        employee={booking.employee}
        startTime={new Date(booking.slotTime)}
        appointmentId={createdAppointment}
      />
    )
  }

  return (
    <div>
      {/* Step indicator */}
      <div className="mb-6 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                i < currentStepIndex
                  ? 'bg-emerald-500 text-white'
                  : i === currentStepIndex
                  ? 'bg-zinc-900 text-white'
                  : 'bg-zinc-200 text-zinc-500'
              }`}
            >
              {i < currentStepIndex ? <Check className="h-3 w-3" /> : i + 1}
            </div>
            <span
              className={`hidden text-sm sm:block ${
                i === currentStepIndex ? 'font-medium text-zinc-900' : 'text-zinc-500'
              }`}
            >
              {stepLabels[s]}
            </span>
            {i < STEPS.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5 text-zinc-300" />
            )}
          </div>
        ))}
      </div>

      {/* Back button */}
      {step !== 'service' && (
        <button
          onClick={goBack}
          className="mb-5 flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Atrás
        </button>
      )}

      {/* ── STEP 1: Select service ── */}
      {step === 'service' && (
        <div>
          <h2 className="mb-1 text-xl font-bold text-zinc-900">¿Qué servicio necesitas?</h2>
          <p className="mb-5 text-sm text-zinc-500">Selecciona el servicio que quieres reservar</p>
          <div className="space-y-2">
            {services.map((service) => (
              <button
                key={service.id}
                onClick={() => selectService(service)}
                className="group flex w-full items-center justify-between rounded-2xl border border-zinc-100 bg-white p-4 text-left shadow-sm transition-all hover:border-zinc-300 hover:shadow-md active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-zinc-900">{service.name}</p>
                  {service.description && (
                    <p className="mt-0.5 text-sm text-zinc-500 truncate">{service.description}</p>
                  )}
                  <div className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500">
                    <Clock className="h-3 w-3" />
                    {formatDuration(service.duration_minutes)}
                  </div>
                </div>
                <div className="ml-4 flex items-center gap-3">
                  <span className="text-lg font-bold text-zinc-900">{formatPrice(service.price)}</span>
                  <ChevronRight className="h-4 w-4 text-zinc-300 group-hover:text-zinc-600 transition-colors" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── STEP 2: Select employee ── */}
      {step === 'employee' && booking.service && (
        <div>
          <div className="mb-5 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <p className="text-xs text-zinc-500">Servicio seleccionado</p>
            <p className="font-semibold text-zinc-900">{booking.service.name}</p>
            <p className="text-sm text-zinc-500">
              {formatDuration(booking.service.duration_minutes)} · {formatPrice(booking.service.price)}
            </p>
          </div>

          <h2 className="mb-1 text-xl font-bold text-zinc-900">¿Con quién quieres la cita?</h2>
          <p className="mb-5 text-sm text-zinc-500">Selecciona el profesional de tu preferencia</p>

          <div className="space-y-2">
            {employeesForService(booking.service.id).map((emp) => (
              <button
                key={emp.id}
                onClick={() => selectEmployee(emp)}
                className="group flex w-full items-center gap-4 rounded-2xl border border-zinc-100 bg-white p-4 text-left shadow-sm transition-all hover:border-zinc-300 hover:shadow-md active:scale-[0.99]"
              >
                <Avatar src={emp.avatar_url} name={emp.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-zinc-900">{emp.name}</p>
                  {emp.bio && (
                    <p className="mt-0.5 text-sm text-zinc-500 line-clamp-2">{emp.bio}</p>
                  )}
                  {durationWith(emp, booking.service!) !== booking.service!.duration_minutes && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-500">
                      <Clock className="h-3 w-3" /> Con {emp.name.split(' ')[0]}: {formatDuration(durationWith(emp, booking.service!))}
                    </p>
                  )}
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-300 group-hover:text-zinc-600 transition-colors" />
              </button>
            ))}

            {employeesForService(booking.service.id).length === 0 && (
              <div className="rounded-2xl border border-zinc-100 bg-white p-8 text-center shadow-sm">
                <p className="text-zinc-500">No hay profesionales disponibles para este servicio.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── STEP 3: Select date and time ── */}
      {step === 'datetime' && booking.service && booking.employee && (
        <div>
          <div className="mb-5 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <Avatar src={booking.employee.avatar_url} name={booking.employee.name} size="md" />
              <div>
                <p className="font-semibold text-zinc-900">{booking.employee.name}</p>
                <p className="text-sm text-zinc-500">
                  {booking.service.name} · {formatDuration(durationWith(booking.employee, booking.service))}
                </p>
              </div>
            </div>
          </div>

          <SlotPicker
            employeeId={booking.employee.id}
            serviceId={booking.service.id}
            durationMinutes={durationWith(booking.employee, booking.service)}
            employeeHours={booking.employee.employee_hours}
            businessHours={businessHours}
            onSelectSlot={selectSlot}
          />
        </div>
      )}

      {/* ── STEP 4: Confirm ── */}
      {step === 'confirm' && booking.service && booking.employee && booking.slotTime && (
        <div>
          <h2 className="mb-5 text-xl font-bold text-zinc-900">Confirma tu reserva</h2>

          <div className="mb-5 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
            <div className="space-y-4">
              <div className="flex items-center justify-between py-3 border-b border-zinc-50">
                <span className="text-sm text-zinc-500">Servicio</span>
                <span className="font-medium text-zinc-900">{booking.service.name}</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-zinc-50">
                <span className="text-sm text-zinc-500">Profesional</span>
                <div className="flex items-center gap-2">
                  <Avatar src={booking.employee.avatar_url} name={booking.employee.name} size="sm" />
                  <span className="font-medium text-zinc-900">{booking.employee.name}</span>
                </div>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-zinc-50">
                <span className="text-sm text-zinc-500">Fecha</span>
                <span className="font-medium text-zinc-900 capitalize">
                  {formatDate(new Date(booking.slotTime), 'EEEE d MMMM')}
                </span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-zinc-50">
                <span className="text-sm text-zinc-500">Hora</span>
                <span className="font-medium text-zinc-900">{formatTime(new Date(booking.slotTime))}</span>
              </div>
              <div className="flex items-center justify-between py-3 border-b border-zinc-50">
                <span className="text-sm text-zinc-500">Duración</span>
                <span className="font-medium text-zinc-900">{formatDuration(durationWith(booking.employee, booking.service))}</span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-sm font-semibold text-zinc-900">Total</span>
                <span className="text-xl font-bold text-zinc-900">{formatPrice(booking.service.price)}</span>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {deposit > 0 && (
            <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4">
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="text-sm">
                <p className="font-semibold text-zinc-900">Señal de {formatPrice(deposit)} para confirmar</p>
                <p className="mt-0.5 text-zinc-600">
                  Se paga ahora con tarjeta y se descuenta del total. El resto ({formatPrice(booking.service.price - deposit)}) lo pagas en el local.
                </p>
              </div>
            </div>
          )}

          <p className="mb-4 text-xs text-zinc-500 text-center">
            {deposit > 0
              ? 'Tienes 30 minutos para pagar la señal; si no, el hueco se libera.'
              : 'El pago se realiza en el local.'}{' '}
            Al confirmar aceptas las condiciones de cancelación.
          </p>

          <Button
            fullWidth
            size="lg"
            loading={isSubmitting}
            onClick={confirmBooking}
          >
            {deposit > 0 ? `Pagar señal de ${formatPrice(deposit)}` : 'Confirmar reserva'}
          </Button>
        </div>
      )}
    </div>
  )
}
