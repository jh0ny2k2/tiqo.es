'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { ACTIVE_BUSINESS_COOKIE } from '@/lib/business'
import { findInvitation } from '@/lib/invitations'

export async function acceptInvitation(token: string): Promise<{ error: string } | void> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?redirectTo=${encodeURIComponent(`/invitacion/${token}`)}`)

  const { state, invitation } = await findInvitation(token)
  if (state !== 'valid' || !invitation) return { error: 'Esta invitación ya no es válida. Pide una nueva a tu negocio.' }
  if ((user.email ?? '').toLowerCase() !== invitation.email.toLowerCase()) {
    return { error: `Esta invitación es para ${invitation.email}. Entra con esa cuenta.` }
  }

  const admin = createServiceClient()

  const { data: employee } = await admin
    .from('employees')
    .select('id, user_id')
    .eq('id', invitation.employee_id)
    .eq('business_id', invitation.business_id)
    .maybeSingle()
  if (!employee) return { error: 'El perfil de empleado ya no existe.' }
  if (employee.user_id && employee.user_id !== user.id) {
    return { error: 'Este perfil ya está vinculado a otra cuenta.' }
  }

  const { data: existing } = await admin
    .from('business_members')
    .select('role')
    .eq('business_id', invitation.business_id)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!existing) {
    const { error } = await admin
      .from('business_members')
      .insert({ business_id: invitation.business_id, user_id: user.id, role: 'employee' })
    if (error) return { error: 'No se pudo completar la invitación.' }
  }

  const { error: linkError } = await admin
    .from('employees')
    .update({ user_id: user.id })
    .eq('id', employee.id)
  if (linkError) return { error: 'Ya estás vinculado a otro perfil de este negocio.' }

  await admin
    .from('employee_invitations')
    .update({ accepted_at: new Date().toISOString() })
    .eq('id', invitation.id)

  // So future logins land on the dashboard instead of the customer area.
  if (user.user_metadata?.account_type !== 'business') {
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, account_type: 'business' },
    })
  }

  ;(await cookies()).set(ACTIVE_BUSINESS_COOKIE, invitation.business_id, {
    path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 365,
  })
  redirect('/dashboard')
}
