import Link from 'next/link'
import { Suspense } from 'react'
import { LoginForm } from './login-form'
import { Logo } from '@/components/brand/logo'
import { safeRedirectPath } from '@/lib/utils'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ redirectTo?: string }> }) {
  // Keep where the visitor was going (e.g. a booking) if they sign up instead.
  const redirectTo = safeRedirectPath((await searchParams).redirectTo)
  const booking = redirectTo?.startsWith('/negocio/') ?? false

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <Logo size="md" />
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">{booking ? 'Entra para reservar' : 'Bienvenido de nuevo'}</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            {booking ? 'Inicia sesión o crea tu cuenta gratis en un minuto' : 'Inicia sesión en tu cuenta'}
          </p>
        </div>

        <Suspense fallback={<div className="h-48 rounded-2xl bg-zinc-100 animate-pulse" />}>
          <LoginForm />
        </Suspense>

        <p className="mt-5 text-center text-sm text-zinc-500">
          ¿No tienes cuenta?{' '}
          <Link
            href={redirectTo ? `/auth/register?redirectTo=${encodeURIComponent(redirectTo)}` : '/auth/register'}
            className="font-medium text-zinc-900 hover:underline"
          >
            {booking ? 'Crea tu cuenta gratis' : 'Regístrate gratis'}
          </Link>
        </p>
      </div>
    </div>
  )
}
