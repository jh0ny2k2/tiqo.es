import Link from 'next/link'
import type { Metadata } from 'next'
import { Scissors, Users, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { findInvitation } from '@/lib/invitations'
import { AcceptInvitationButton } from './accept-button'

export const metadata: Metadata = { title: 'Invitación al equipo' }

interface Props {
  params: Promise<{ token: string }>
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900">
            <Scissors className="h-4 w-4 text-white" />
          </div>
          <span className="text-xl font-bold text-zinc-900">Tiqo</span>
        </Link>
        <div className="rounded-2xl border border-zinc-100 bg-white p-6 text-center shadow-sm">{children}</div>
      </div>
    </div>
  )
}

export default async function InvitationPage({ params }: Props) {
  const { token } = await params
  const { state, invitation } = await findInvitation(token)

  if (state !== 'valid' || !invitation) {
    const text = {
      invalid: 'Este enlace no es válido o ha sido anulado.',
      expired: 'Esta invitación ha caducado.',
      used: 'Esta invitación ya se ha usado.',
      valid: '',
    }[state]
    return (
      <Shell>
        <AlertCircle className="mx-auto h-8 w-8 text-zinc-300" />
        <p className="mt-3 font-semibold text-zinc-900">{text}</p>
        <p className="mt-1 text-sm text-zinc-500">
          {state === 'used' ? 'Inicia sesión para ver tu agenda.' : 'Pide a tu negocio que te envíe una nueva.'}
        </p>
        <Link href="/auth/login" className="mt-5 inline-block text-sm font-semibold text-zinc-900 underline">
          Ir a iniciar sesión
        </Link>
      </Shell>
    )
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const here = `/invitacion/${token}`
  const emailMatches = user && (user.email ?? '').toLowerCase() === invitation.email.toLowerCase()

  return (
    <Shell>
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100">
        <Users className="h-5 w-5 text-zinc-600" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-zinc-400">Invitación al equipo</p>
      <h1 className="mt-1 text-xl font-bold text-zinc-900">{invitation.businessName}</h1>
      <p className="mt-2 text-sm text-zinc-500">
        {invitation.employeeName ? `${invitation.employeeName}, te` : 'Te'} han invitado a ver tu agenda y gestionar tus citas.
      </p>

      {!user && (
        <div className="mt-6 space-y-2">
          <Link
            href={`/auth/register?invite=${token}&email=${encodeURIComponent(invitation.email)}`}
            className="block rounded-xl bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700"
          >
            Crear mi cuenta
          </Link>
          <Link
            href={`/auth/login?redirectTo=${encodeURIComponent(here)}`}
            className="block rounded-xl border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Ya tengo cuenta
          </Link>
          <p className="pt-1 text-xs text-zinc-400">Usa el email {invitation.email}</p>
        </div>
      )}

      {user && !emailMatches && (
        <div className="mt-6 rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-800">
          Has iniciado sesión como <strong>{user.email}</strong>, pero la invitación es para{' '}
          <strong>{invitation.email}</strong>. Cierra sesión y entra con esa cuenta.
        </div>
      )}

      {user && emailMatches && <AcceptInvitationButton token={token} />}
    </Shell>
  )
}
