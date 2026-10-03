import Link from 'next/link'
import { Suspense } from 'react'
import { Scissors } from 'lucide-react'
import { LoginForm } from './login-form'

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900">
              <Scissors className="h-4 w-4 text-white" />
            </div>
            <span className="text-xl font-bold text-zinc-900">Tiqo</span>
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">Bienvenido de nuevo</h1>
          <p className="mt-1.5 text-sm text-zinc-500">Inicia sesión en tu cuenta</p>
        </div>

        <Suspense fallback={<div className="h-48 rounded-2xl bg-zinc-100 animate-pulse" />}>
          <LoginForm />
        </Suspense>

        <p className="mt-5 text-center text-sm text-zinc-500">
          ¿No tienes cuenta?{' '}
          <Link href="/auth/register" className="font-medium text-zinc-900 hover:underline">
            Regístrate gratis
          </Link>
        </p>
      </div>
    </div>
  )
}
