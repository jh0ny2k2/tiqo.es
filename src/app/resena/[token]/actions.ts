'use server'

import { revalidatePath } from 'next/cache'
import { createPublicClient } from '@/lib/supabase/public'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function submitReviewByToken(token: string, rating: number, comment: string): Promise<string | null> {
  if (!UUID_RE.test(token)) return 'Este enlace no es válido.'
  const supabase = createPublicClient()
  const { error } = await supabase.rpc('submit_review_by_token', {
    p_token: token,
    p_rating: Math.round(rating),
    p_comment: comment.slice(0, 1000),
  })
  if (error) {
    return error.message.replace(/^(INVALID|NOT_FOUND|ALREADY_REVIEWED):\s*/, '') || 'No se pudo guardar. Inténtalo de nuevo.'
  }
  const { data } = await supabase.rpc('get_review_context', { p_token: token }).maybeSingle<{ business_slug: string }>()
  if (data?.business_slug) revalidatePath(`/negocio/${data.business_slug}`)
  return null
}
