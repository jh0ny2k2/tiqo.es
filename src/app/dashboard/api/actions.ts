'use server'

import { revalidatePath } from 'next/cache'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { generateApiKey } from '@/lib/api-keys'
import { createClient } from '@/lib/supabase/server'

export async function createApiKey(name: string): Promise<{ key?: string; error?: string }> {
  const ctx = await requireOwner()
  if (!hasFeature(ctx.plan.plan, 'api_access')) return { error: 'La API requiere el plan Business.' }

  const clean = name.trim().slice(0, 60) || 'Clave sin nombre'
  const { key, prefix, hash } = generateApiKey()

  // RLS re-checks ownership and the Business plan.
  const supabase = await createClient()
  const { error } = await supabase.from('api_keys').insert({
    business_id: ctx.businessId,
    name: clean,
    key_prefix: prefix,
    key_hash: hash,
  })
  if (error) return { error: 'No se pudo crear la clave.' }

  revalidatePath('/dashboard/api')
  return { key }
}

export async function revokeApiKey(id: string) {
  const ctx = await requireOwner()
  const supabase = await createClient()
  await supabase
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .eq('business_id', ctx.businessId)
  revalidatePath('/dashboard/api')
}
