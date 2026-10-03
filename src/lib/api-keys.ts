import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { createServiceClient } from '@/lib/supabase/admin'

const PREFIX = 'tq_live_'

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = PREFIX + randomBytes(24).toString('base64url')
  return { key, prefix: key.slice(0, PREFIX.length + 6), hash: hashApiKey(key) }
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export function apiError(status: number, message: string): Response {
  return Response.json({ error: message }, { status })
}

/** Resolves the business for a `Authorization: Bearer tq_live_…` request. */
export async function authenticateApiRequest(
  request: Request,
): Promise<{ businessId: string; admin: ReturnType<typeof createServiceClient> } | Response> {
  const header = request.headers.get('authorization') ?? ''
  const key = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!key.startsWith(PREFIX)) return apiError(401, 'Falta la clave de API (Authorization: Bearer tq_live_…)')

  const admin = createServiceClient()
  const { data: row } = await admin
    .from('api_keys')
    .select('id, business_id')
    .eq('key_hash', hashApiKey(key))
    .is('revoked_at', null)
    .maybeSingle()

  if (!row) return apiError(401, 'Clave de API no válida o revocada')

  const { data: plan } = await admin.rpc('business_effective_plan', { bid: row.business_id })
  if (plan !== 'business') return apiError(403, 'La API requiere el plan Business')

  await admin.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)
  return { businessId: row.business_id as string, admin }
}
