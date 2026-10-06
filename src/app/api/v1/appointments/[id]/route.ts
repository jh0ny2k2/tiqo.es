import { z } from 'zod'
import type { NextRequest } from 'next/server'
import { authenticateApiRequest } from '@/lib/api-keys'
import { releaseDeposit } from '@/lib/deposits'
import { sendCancellationToCustomer } from '@/lib/booking-emails'

const SELECT = `id, start_time, end_time, status, price, notes, deposit_status, created_at,
  service:services(id, name), employee:employees(id, name), customer:customers(id, name, email, phone)`

export async function GET(request: NextRequest, ctx: RouteContext<'/api/v1/appointments/[id]'>) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth
  const { id } = await ctx.params

  const { data } = await auth.admin
    .from('appointments')
    .select(SELECT)
    .eq('id', id)
    .eq('business_id', auth.businessId)
    .maybeSingle()

  if (!data) return auth.error(404, 'Cita no encontrada')
  return auth.json({ data })
}

const patchSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'cancelled', 'no_show']).optional(),
  notes: z.string().max(1000).nullable().optional(),
}).refine((v) => v.status !== undefined || v.notes !== undefined, 'Nada que actualizar')

export async function PATCH(request: NextRequest, ctx: RouteContext<'/api/v1/appointments/[id]'>) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth
  const { id } = await ctx.params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return auth.error(400, 'El cuerpo debe ser JSON')
  }
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) {
    return auth.json({ error: 'Datos no válidos', details: parsed.error.issues }, { status: 422 })
  }

  const { data: before } = await auth.admin
    .from('appointments')
    .select('id, status, deposit_status, stripe_checkout_session_id')
    .eq('id', id)
    .eq('business_id', auth.businessId)
    .maybeSingle()
  if (!before) return auth.error(404, 'Cita no encontrada')

  const { error } = await auth.admin
    .from('appointments')
    .update(parsed.data)
    .eq('id', id)
    .eq('business_id', auth.businessId)
  if (error) return auth.error(500, 'No se pudo actualizar la cita')

  // Same as cancelling from the dashboard: full deposit refund + customer email.
  if (parsed.data.status === 'cancelled' && ['pending', 'confirmed'].includes(before.status)) {
    const { refunded } = await releaseDeposit(before)
    await sendCancellationToCustomer(before.id, refunded)
  }

  const { data } = await auth.admin.from('appointments').select(SELECT).eq('id', id).single()
  return auth.json({ data })
}
