import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { createServiceClient } from '@/lib/supabase/admin'

export function newInvitationToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashInvitationToken(token) }
}

export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export interface InvitationDetails {
  id: string
  business_id: string
  employee_id: string
  email: string
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
  businessName: string
  employeeName: string
}

export type InvitationState = 'valid' | 'invalid' | 'expired' | 'used'

export async function findInvitation(token: string): Promise<{ state: InvitationState; invitation: InvitationDetails | null }> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { state: 'invalid', invitation: null }

  const { data } = await createServiceClient()
    .from('employee_invitations')
    .select('id, business_id, employee_id, email, expires_at, accepted_at, revoked_at, businesses(name), employees(name)')
    .eq('token_hash', hashInvitationToken(token))
    .maybeSingle()

  if (!data) return { state: 'invalid', invitation: null }

  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] ?? null : v)
  const row = data as unknown as Omit<InvitationDetails, 'businessName' | 'employeeName'> & {
    businesses: { name: string } | { name: string }[] | null
    employees: { name: string } | { name: string }[] | null
  }
  const invitation: InvitationDetails = {
    id: row.id,
    business_id: row.business_id,
    employee_id: row.employee_id,
    email: row.email,
    expires_at: row.expires_at,
    accepted_at: row.accepted_at,
    revoked_at: row.revoked_at,
    businessName: one(row.businesses)?.name ?? 'tu barbería',
    employeeName: one(row.employees)?.name ?? '',
  }

  if (invitation.revoked_at) return { state: 'invalid', invitation }
  if (invitation.accepted_at) return { state: 'used', invitation }
  if (new Date(invitation.expires_at) < new Date()) return { state: 'expired', invitation }
  return { state: 'valid', invitation }
}
