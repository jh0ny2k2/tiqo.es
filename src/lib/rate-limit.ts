import 'server-only'
import { createServiceClient } from '@/lib/supabase/admin'

export interface RateRule {
  bucket: string
  limit: number
  /** Window length in seconds. */
  window: number
}

export interface RateResult {
  allowed: boolean
  limit: number
  remaining: number
  resetSeconds: number
}

/**
 * Counts one hit against every rule (shared across server instances, stored
 * in Postgres). If the database can't be reached we let the request through:
 * a broken limiter must not take the API down.
 */
export async function rateLimit(rules: RateRule[]): Promise<RateResult> {
  try {
    const { data, error } = await createServiceClient().rpc('rate_limit_hit', { p_rules: rules })
    const row = (Array.isArray(data) ? data[0] : data) as
      | { allowed: boolean; rule_limit: number; remaining: number; reset_seconds: number }
      | null
    if (error || !row) throw error ?? new Error('empty rate_limit_hit result')
    return { allowed: row.allowed, limit: row.rule_limit, remaining: row.remaining, resetSeconds: row.reset_seconds }
  } catch (err) {
    console.error('rateLimit failed (allowing request)', err)
    return { allowed: true, limit: rules[0]?.limit ?? 0, remaining: rules[0]?.limit ?? 0, resetSeconds: rules[0]?.window ?? 0 }
  }
}

/** Standard headers (IETF draft "RateLimit" fields + Retry-After when blocked). */
export function rateLimitHeaders(r: RateResult): Record<string, string> {
  const h: Record<string, string> = {
    'RateLimit-Limit': String(r.limit),
    'RateLimit-Remaining': String(r.remaining),
    'RateLimit-Reset': String(r.resetSeconds),
  }
  if (!r.allowed) h['Retry-After'] = String(r.resetSeconds)
  return h
}

/** Client IP behind Netlify's proxy. */
export function clientIp(headers: Headers): string {
  return headers.get('x-nf-client-connection-ip')
    ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown'
}
