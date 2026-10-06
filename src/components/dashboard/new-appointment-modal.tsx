'use client'

import { useState, useMemo } from 'react'
import { format, parse, addMinutes } from 'date-fns'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/modal'
import { QuickBlockForm } from './quick-block-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatPrice, zonedDateTime } from '@/lib/utils'
import { sendStaffBookingConfirmation } from '@/app/dashboard/actions'
import { UserPlus, Search } from 'lucide-react'

interface Service  { id: string; name: string; duration_minutes: number; price: number }
interface Employee { id: string; name: string; avatar_url: string | null; employee_services: { service_id: string; duration_minutes?: number | null }[] }
interface Customer { id: string; name: string; phone: string | null; email: string | null }

interface Props {
  open: boolean
  onClose: () => void
  onCreated: () => void
  businessId: string
  employees: Employee[]
  services: Service[]
  customers: Customer[]
  prefillDate: string   // yyyy-MM-dd
  prefillTime: string   // HH:mm
  prefillEmployeeId?: string
  /** Owners can also block time for the whole business. */
  canBlockBusiness?: boolean
}

function timeSlots(from = '08:00', to = '21:00', step = 30) {
  const slots: string[] = []
  let cur = parse(from, 'HH:mm', new Date())
  const end = parse(to,   'HH:mm', new Date())
  while (cur <= end) {
    slots.push(format(cur, 'HH:mm'))
    cur = addMinutes(cur, step)
  }
  return slots
}

const ALL_SLOTS = timeSlots()

export function NewAppointmentModal({
  open, onClose, onCreated,
  businessId, employees, services, customers,
  prefillDate, prefillTime, prefillEmployeeId, canBlockBusiness = false,
}: Props) {
  const [tab, setTab] = useState<'cita' | 'bloqueo'>('cita')
  const [employeeId, setEmployeeId]     = useState(prefillEmployeeId ?? '')
  const [serviceId,  setServiceId]      = useState('')
  const [date,       setDate]           = useState(prefillDate)
  const [time,       setTime]           = useState(prefillTime)
  const [custQuery,  setCustQuery]      = useState('')
  const [customerId, setCustomerId]     = useState('')
  const [newMode,    setNewMode]        = useState(false)
  const [newName,    setNewName]        = useState('')
  const [newPhone,   setNewPhone]       = useState('')
  const [loading,    setLoading]        = useState(false)
  const [error,      setError]          = useState<string | null>(null)

  // Services available for selected employee
  const availableServices = useMemo(() => {
    if (!employeeId) return services
    const emp = employees.find((e) => e.id === employeeId)
    if (!emp) return services
    const ids = new Set(emp.employee_services.map((es) => es.service_id))
    return services.filter((s) => ids.has(s.id))
  }, [employeeId, employees, services])

  const selectedService = services.find((s) => s.id === serviceId)
  // The professional may have their own time for this service.
  const selectedDuration = selectedService
    ? employees.find((e) => e.id === employeeId)?.employee_services.find((es) => es.service_id === selectedService.id)?.duration_minutes
      ?? selectedService.duration_minutes
    : 0

  // Customer search
  const matchedCustomers = useMemo(() => {
    if (!custQuery.trim()) return customers.slice(0, 8)
    const q = custQuery.toLowerCase()
    return customers.filter((c) =>
      c.name.toLowerCase().includes(q) || c.phone?.includes(q) || c.email?.toLowerCase().includes(q)
    ).slice(0, 8)
  }, [customers, custQuery])

  const selectedCustomer = customers.find((c) => c.id === customerId)

  const canSubmit = !!employeeId && !!serviceId && !!date && !!time && (!!customerId || (newMode && newName.trim()))

  const handleSubmit = async () => {
    if (!canSubmit) return
    setLoading(true)
    setError(null)

    const supabase = createClient()
    let finalCustomerId = customerId

    // Create customer inline if needed
    if (newMode && !customerId) {
      const { data: newCust, error: custErr } = await supabase
        .from('customers')
        .insert({
          business_id: businessId,
          name: newName.trim(),
          phone: newPhone.trim() || null,
        } as Record<string, unknown>)
        .select('id')
        .single()

      if (custErr || !newCust) {
        setError('No se pudo crear el cliente.')
        setLoading(false)
        return
      }
      finalCustomerId = (newCust as { id: string }).id
    }

    const service = services.find((s) => s.id === serviceId)!
    const start    = zonedDateTime(date, time)
    const startISO = start.toISOString()
    const endISO   = addMinutes(start, selectedDuration || service.duration_minutes).toISOString()

    const { data: created, error: rpcErr } = await supabase.rpc('create_appointment_safely', {
      p_business_id:  businessId,
      p_employee_id:  employeeId,
      p_service_id:   serviceId,
      p_customer_id:  finalCustomerId,
      p_start_time:   startISO,
      p_end_time:     endISO,
      p_price:        service.price,
    })

    if (rpcErr) {
      setError(rpcErr.message.includes('SLOT_TAKEN')
        ? 'Ese horario ya está ocupado. Elige otro.'
        : `Error: ${rpcErr.message}`)
      setLoading(false)
      return
    }

    const createdId = (created as { id?: string } | null)?.id
    if (createdId) void sendStaffBookingConfirmation(createdId).catch(() => {})

    onCreated()
    onClose()
  }

  const label = (s: string) => (
    <span className="block text-xs font-medium text-zinc-600 mb-1">{s}</span>
  )

  return (
    <Modal open={open} onClose={onClose} title={tab === 'cita' ? 'Nueva cita' : 'Bloquear tiempo'} size="sm">
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1">
        {([['cita', 'Cita'], ['bloqueo', 'Bloquear']] as const).map(([t, l]) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-lg py-1.5 text-sm font-medium transition-colors ${tab === t ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === 'bloqueo' ? (
        <QuickBlockForm
          businessId={businessId}
          employees={employees}
          prefillDate={prefillDate}
          prefillTime={prefillTime}
          prefillEmployeeId={prefillEmployeeId}
          canBlockBusiness={canBlockBusiness}
          onDone={() => { onCreated(); onClose() }}
        />
      ) : (
      <div className="space-y-4">

        {/* Employee */}
        <div>
          {label('Profesional')}
          <select
            value={employeeId}
            onChange={(e) => { setEmployeeId(e.target.value); setServiceId('') }}
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
          >
            <option value="">Seleccionar…</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>

        {/* Service */}
        <div>
          {label('Servicio')}
          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
          >
            <option value="">Seleccionar…</option>
            {availableServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.duration_minutes} min · {formatPrice(s.price)}
              </option>
            ))}
          </select>
          {selectedService && (
            <p className="mt-1 text-xs text-zinc-500">
              Finalizará a las {
                format(addMinutes(parse(time, 'HH:mm', new Date()), selectedDuration), 'HH:mm')
              }
            </p>
          )}
        </div>

        {/* Date + Time */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            {label('Fecha')}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
            />
          </div>
          <div>
            {label('Hora')}
            <select
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
            >
              {ALL_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Customer */}
        <div>
          {label('Cliente')}
          {!newMode ? (
            <div className="relative">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={selectedCustomer ? selectedCustomer.name : custQuery}
                    onChange={(e) => { setCustQuery(e.target.value); setCustomerId('') }}
                    onFocus={() => { if (selectedCustomer) { setCustQuery(''); setCustomerId('') } }}
                    placeholder="Buscar cliente…"
                    className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pl-8 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setNewMode(true)}
                  title="Nuevo cliente"
                  className="rounded-xl border border-zinc-200 p-2.5 text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 transition-colors"
                >
                  <UserPlus className="h-4 w-4" />
                </button>
              </div>

              {/* Dropdown */}
              {!customerId && custQuery && (
                <div className="absolute z-10 mt-1 w-full rounded-xl border border-zinc-100 bg-white py-1 shadow-lg">
                  {matchedCustomers.length === 0 ? (
                    <p className="px-3 py-2 text-sm text-zinc-500">Sin resultados</p>
                  ) : (
                    matchedCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => { setCustomerId(c.id); setCustQuery('') }}
                        className="flex w-full flex-col px-3 py-2 text-left hover:bg-zinc-50 transition-colors"
                      >
                        <span className="text-sm font-medium text-zinc-900">{c.name}</span>
                        {c.phone && <span className="text-xs text-zinc-500">{c.phone}</span>}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-zinc-100 bg-zinc-50 p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-zinc-600">Nuevo cliente</span>
                <button
                  type="button"
                  onClick={() => setNewMode(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-700"
                >
                  Buscar existente
                </button>
              </div>
              <Input
                placeholder="Nombre *"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <Input
                placeholder="Teléfono (opcional)"
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
        )}

        <div className="flex gap-2 pt-1">
          <Button variant="secondary" fullWidth onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button fullWidth loading={loading} onClick={handleSubmit} disabled={!canSubmit}>
            Crear cita
          </Button>
        </div>
      </div>
      )}
    </Modal>
  )
}
