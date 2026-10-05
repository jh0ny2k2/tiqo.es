'use client'

import Link from 'next/link'
import { CheckCircle, Calendar, Clock, User, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { formatPrice, formatDuration, formatDate, formatTime } from '@/lib/utils'
import type { Service, Employee } from '@/types/database'

interface Props {
  businessName: string
  businessSlug: string
  service: Service
  employee: Pick<Employee, 'id' | 'name' | 'avatar_url'>
  startTime: Date
  appointmentId: string | null
}

export function BookingConfirmation({ businessName, businessSlug, service, employee, startTime }: Props) {
  return (
    <div className="text-center">
      {/* Success icon */}
      <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50">
        <CheckCircle className="h-10 w-10 text-emerald-500" />
      </div>

      <h2 className="mb-1 text-2xl font-bold text-zinc-900">¡Reserva confirmada!</h2>
      <p className="mb-7 text-zinc-500">Te hemos enviado un email de confirmación</p>

      {/* Booking summary */}
      <div className="mb-6 rounded-2xl border border-zinc-100 bg-white p-5 text-left shadow-sm">
        <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-500">
          Resumen de tu cita
        </p>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100">
              <Calendar className="h-4 w-4 text-zinc-600" />
            </div>
            <div>
              <p className="text-xs text-zinc-500">Fecha</p>
              <p className="font-medium capitalize text-zinc-900">
                {formatDate(startTime, 'EEEE d MMMM yyyy')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100">
              <Clock className="h-4 w-4 text-zinc-600" />
            </div>
            <div>
              <p className="text-xs text-zinc-500">Hora</p>
              <p className="font-medium text-zinc-900">
                {formatTime(startTime)} · {formatDuration(service.duration_minutes)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Avatar src={employee.avatar_url} name={employee.name} size="sm" />
            <div>
              <p className="text-xs text-zinc-500">Profesional</p>
              <p className="font-medium text-zinc-900">{employee.name}</p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-zinc-50 pt-3">
            <div>
              <p className="text-xs text-zinc-500">Servicio</p>
              <p className="font-medium text-zinc-900">{service.name}</p>
            </div>
            <span className="text-lg font-bold text-zinc-900">{formatPrice(service.price)}</span>
          </div>
        </div>
      </div>

      <p className="mb-6 text-sm text-zinc-500">El pago se realiza en {businessName}</p>

      <div className="flex flex-col gap-3">
        <Link href={`/negocio/${businessSlug}`}>
          <Button variant="outline" fullWidth>
            Volver al negocio
          </Button>
        </Link>
        <Link href="/mi-cuenta/citas">
          <Button fullWidth className="gap-2">
            Ver mis citas
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  )
}
