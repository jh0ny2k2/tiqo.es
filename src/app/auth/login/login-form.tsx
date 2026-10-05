'use client'

import { useState } from 'react'
import { Turnstile, isTurnstileEnabled } from '@/components/turnstile'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { safeRedirectPath } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const schema = z.object({
  email: z.string().email('Email no válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
})

type FormData = z.infer<typeof schema>

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = safeRedirectPath(searchParams.get('redirectTo'))
  const [serverError, setServerError] = useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    const supabase = createClient()
    if (isTurnstileEnabled && !captchaToken) {
      setServerError('Completa la verificación de seguridad.')
      return
    }
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      ...data,
      ...(captchaToken ? { options: { captchaToken } } : {}),
    })

    if (error) {
      setServerError('Email o contraseña incorrectos.')
      // Turnstile tokens are single-use: get a fresh one for the next try.
      setCaptchaToken(null)
      setCaptchaKey((k) => k + 1)
      return
    }

    // If there's an explicit redirectTo (e.g. from a protected page), honour it
    if (redirectTo) {
      router.push(redirectTo)
      router.refresh()
      return
    }

    // Otherwise route by account type
    const accountType = authData.user?.user_metadata?.account_type ?? 'business'
    router.push(accountType === 'customer' ? '/explorar' : '/dashboard')
    router.refresh()
  }

  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Email"
          type="email"
          placeholder="tu@email.com"
          autoComplete="email"
          {...register('email')}
          error={errors.email?.message}
        />
        <div>
          <Input
            label="Contraseña"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            {...register('password')}
            error={errors.password?.message}
          />
          <div className="mt-1.5 text-right">
            <Link href="/auth/forgot-password" className="text-xs text-zinc-500 hover:text-zinc-900">
              ¿Olvidaste la contraseña?
            </Link>
          </div>
        </div>

        {serverError && (
          <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
            {serverError}
          </p>
        )}

        <Turnstile key={captchaKey} onToken={setCaptchaToken} />

        <Button type="submit" fullWidth loading={isSubmitting} size="lg" className="mt-2">
          Iniciar sesión
        </Button>
      </form>
    </div>
  )
}
