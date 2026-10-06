import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { createServiceClient } from '@/lib/supabase/admin'
import { clientIp, rateLimit, rateLimitHeaders } from '@/lib/rate-limit'

const PREFIX = 'tq_live_'

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = PREFIX + randomBytes(24).toString('base64url')
  return { key, prefix: key.slice(0, PREFIX.length + 6), hash: hashApiKey(key) }
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export function apiError(status: number, message: string, headers?: Record<string, string>): Response {
  return Response.json({ error: message }, { status, headers })
}

/** Per API key: 60 requests per minute and 1000 per hour. */
export const API_LIMITS = { perMinute: 60, perHour: 1000 }
/** Requests with a wrong key, per IP and minute (stops key guessing/floods). */
const BAD_KEY_LIMIT = 30

export interface ApiAuth {
  businessId: string
  admin: ReturnType<typeof createServiceClient>
  /** JSON response carrying the RateLimit-* headers. */
  json: (body: unknown, init?: ResponseInit) => Response
  error: (status: number, message: string) => Response
}

function tooManyRequests(headers: Record<string, string>): Response {
  return apiError(429, `Demasiadas peticiones. Vuelve a intentarlo en ${headers['Retry-After'] ?? 'unos'} segundos.`, headers)
}

async function badKey(request: Request, message: string): Promise<Response> {
  const r = await rateLimit([{ bucket: `api-bad:${clientIp(request.headers)}`, limit: BAD_KEY_LIMIT, window: 60 }])
  return r.allowed ? apiError(401, message) : tooManyRequests(rateLimitHeaders(r))
}

/** Resolves the business for a `Authorization: Bearer tq_live_…` request. */
export async function authenticateApiRequest(request: Request): Promise<ApiAuth | Response> {
  const header = request.headers.get('authorization') ?? ''
  const key = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!key.startsWith(PREFIX)) return badKey(request, 'Falta la clave de API (Authorization: Bearer tq_live_…)')

  const admin = createServiceClient()
  const { data: row } = await admin
    .from('api_keys')
    .select('id, business_id')
    .eq('key_hash', hashApiKey(key))
    .is('revoked_at', null)
    .maybeSingle()

  if (!row) return badKey(request, 'Clave de API no válida o revocada')

  const limit = await rateLimit([
    { bucket: `api:${row.id}:m`, limit: API_LIMITS.perMinute, window: 60 },
    { bucket: `api:${row.id}:h`, limit: API_LIMITS.perHour, window: 3600 },
  ])
  const headers = rateLimitHeaders(limit)
  if (!limit.allowed) return tooManyRequests(headers)

  const { data: plan } = await admin.rpc('business_effective_plan', { bid: row.business_id })
  if (plan !== 'business') return apiError(403, 'La API requiere el plan Business', headers)

  await admin.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', row.id)
  return {
    businessId: row.business_id as string,
    admin,
    json: (body, init) => Response.json(body, { ...init, headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) } }),
    error: (status, message) => apiError(status, message, headers),
  }
}
