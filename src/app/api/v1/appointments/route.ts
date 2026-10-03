import { z } from 'zod'
import { apiError, authenticateApiRequest } from '@/lib/api-keys'
import { sendBookingConfirmation } from '@/lib/booking-emails'

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const

const SELECT = `id, start_time, end_time, status, price, notes, deposit_status, created_at,
  service:services(id, name), employee:employees(id, name), customer:customers(id, name, email, phone)`

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth

  const url = new URL(request.url)
  const from = url.searchParams.get('from')
  const to = url.searchParams.get('to')
  const status = url.searchParams.get('status')
  const limit = Math.min(Number(url.searchParams.get('limit') ?? 100) || 100, 500)

  let query = auth.admin
    .from('appointments')
    .select(SELECT)
    .eq('business_id', auth.businessId)
    .order('start_time')
    .limit(limit)

  if (from) {
    if (Number.isNaN(Date.parse(from))) return apiError(400, '`from` debe ser una fecha ISO 8601')
    query = query.gte('start_time', new Date(from).toISOString())
  }
  if (to) {
    if (Number.isNaN(Date.parse(to))) return apiError(400, '`to` debe ser una fecha ISO 8601')
    query = query.lte('start_time', new Date(to).toISOString())
  }
  if (status) {
    if (!(STATUSES as readonly string[]).includes(status)) return apiError(400, `\`status\` debe ser uno de: ${STATUSES.join(', ')}`)
    query = query.eq('status', status)
  }

  const { data, error } = await query
  if (error) return apiError(500, error.message)
  return Response.json({ data })
}

const createSchema = z.object({
  service_id: z.string().uuid(),
  employee_id: z.string().uuid(),
  start_time: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Fecha ISO 8601 no válida'),
  notes: z.string().max(1000).optional(),
  customer: z.object({
    name: z.string().min(1).max(200),
    email: z.string().email().optional(),
    phone: z.string().max(30).optional(),
  }),
})

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth
  const { admin, businessId } = auth

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return apiError(400, 'El cuerpo debe ser JSON')
  }

  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ error: 'Datos no válidos', details: parsed.error.issues }, { status: 422 })
  }
  const input = parsed.data

  const { data: service } = await admin
    .from('services')
    .select('price, duration_minutes')
    .eq('id', input.service_id)
    .eq('business_id', businessId)
    .eq('is_active', true)
    .maybeSingle()
  if (!service) return apiError(404, 'Servicio no encontrado')

  // Reuse the customer by email when possible.
  let customerId: string | null = null
  if (input.customer.email) {
    const { data: existing } = await admin
      .from('customers')
      .select('id')
      .eq('business_id', businessId)
      .eq('email', input.customer.email)
      .limit(1)
      .maybeSingle()
    customerId = existing?.id ?? null
  }
  if (!customerId) {
    const { data: created, error } = await admin
      .from('customers')
      .insert({
        business_id: businessId,
        name: input.customer.name,
        email: input.customer.email ?? null,
        phone: input.customer.phone ?? null,
      })
      .select('id')
      .single()
    if (error || !created) return apiError(500, 'No se pudo crear el cliente')
    customerId = created.id
  }

  const start = new Date(input.start_time)
  const end = new Date(start.getTime() + service.duration_minutes * 60_000)

  const { data: apt, error } = await admin.rpc('create_appointment_safely', {
    p_business_id: businessId,
    p_employee_id: input.employee_id,
    p_service_id: input.service_id,
    p_customer_id: customerId,
    p_start_time: start.toISOString(),
    p_end_time: end.toISOString(),
    p_price: service.price,
    p_notes: input.notes ?? null,
  })

  if (error) {
    if (error.message.includes('SLOT_TAKEN')) return apiError(409, 'Ese horario ya está ocupado')
    if (error.message.includes('INVALID')) return apiError(422, error.message.replace(/^INVALID:\s*/, ''))
    if (error.message.includes('BUSINESS_INACTIVE')) return apiError(403, 'El negocio no tiene un plan activo')
    return apiError(500, 'No se pudo crear la cita')
  }

  const aptId = (apt as { id: string }).id
  await sendBookingConfirmation(aptId)
  const { data: full } = await admin.from('appointments').select(SELECT).eq('id', aptId).single()
  return Response.json({ data: full }, { status: 201 })
}
