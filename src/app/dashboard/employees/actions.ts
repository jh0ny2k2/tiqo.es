'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireOwner } from '@/lib/business'
import { hasFeature } from '@/lib/plans'
import { createServiceClient } from '@/lib/supabase/admin'
import { appUrl } from '@/lib/stripe'
import { newInvitationToken } from '@/lib/invitations'
import { isEmailConfigured, sendEmail, simpleEmailHtml } from '@/lib/notifications'

interface InviteResult {
  ok: boolean
  message: string
  link?: string
}

export async function inviteEmployee(employeeId: string, rawEmail: string): Promise<InviteResult> {
  const ctx = await requireOwner()
  if (!hasFeature(ctx.plan.plan, 'unlimited_employees')) {
    return { ok: false, message: 'Dar acceso al panel a tu equipo está disponible desde el plan Pro.' }
  }

  const parsed = z.string().trim().toLowerCase().email().safeParse(rawEmail)
  if (!parsed.success) return { ok: false, message: 'Introduce un email válido.' }
  const email = parsed.data

  const admin = createServiceClient()
  const { data: employee } = await admin
    .from('employees')
    .select('id, name, email, user_id, is_active')
    .eq('id', employeeId)
    .eq('business_id', ctx.businessId)
    .maybeSingle()

  if (!employee) return { ok: false, message: 'Empleado no encontrado.' }
  if (!employee.is_active) return { ok: false, message: 'Activa al empleado antes de darle acceso.' }
  if (employee.user_id) return { ok: false, message: 'Este empleado ya tiene acceso al panel.' }

  // Only one live invitation per employee.
  await admin
    .from('employee_invitations')
    .update({ revoked_at: new Date().toISOString() })
    .eq('employee_id', employee.id)
    .is('accepted_at', null)
    .is('revoked_at', null)

  const { token, hash } = newInvitationToken()
  const { error } = await admin.from('employee_invitations').insert({
    business_id: ctx.businessId,
    employee_id: employee.id,
    email,
    token_hash: hash,
    invited_by: ctx.user.id,
  })
  if (error) return { ok: false, message: 'No se pudo crear la invitación.' }

  if (!employee.email) {
    await admin.from('employees').update({ email }).eq('id', employee.id)
  }

  const link = `${appUrl()}/invitacion/${token}`
  let emailSent = false
  if (isEmailConfigured()) {
    emailSent = await sendEmail(email, `${ctx.business.name} te ha invitado a Tiqo`, simpleEmailHtml({
      label: 'Invitación al equipo',
      title: ctx.business.name,
      body: `Hola ${employee.name.split(' ')[0]}, te han dado acceso a Tiqo para que veas tu agenda y gestiones tus citas desde el móvil o el ordenador.`,
      ctaUrl: link,
      ctaLabel: 'Aceptar invitación',
      footer: 'El enlace caduca en 7 días. Si no esperabas este email, puedes ignorarlo.',
    }))
  }

  revalidatePath('/dashboard/employees')
  return {
    ok: true,
    link,
    message: emailSent
      ? `Invitación enviada a ${email}. También puedes pasarle el enlace directamente.`
      : 'Invitación creada. Pásale este enlace al empleado (por ejemplo, por WhatsApp).',
  }
}

export async function revokeEmployeeAccess(employeeId: string): Promise<InviteResult> {
  const ctx = await requireOwner()
  const admin = createServiceClient()

  const { data: employee } = await admin
    .from('employees')
    .select('id, user_id')
    .eq('id', employeeId)
    .eq('business_id', ctx.businessId)
    .maybeSingle()
  if (!employee) return { ok: false, message: 'Empleado no encontrado.' }

  if (employee.user_id) {
    // Never touch the owner's own membership.
    await admin
      .from('business_members')
      .delete()
      .eq('business_id', ctx.businessId)
      .eq('user_id', employee.user_id)
      .eq('role', 'employee')
    await admin.from('employees').update({ user_id: null }).eq('id', employee.id)
  }

  await admin
    .from('employee_invitations')
    .update({ revoked_at: new Date().toISOString() })
    .eq('employee_id', employee.id)
    .is('accepted_at', null)
    .is('revoked_at', null)

  revalidatePath('/dashboard/employees')
  return { ok: true, message: 'Acceso retirado. Sus citas y su historial se mantienen.' }
}
