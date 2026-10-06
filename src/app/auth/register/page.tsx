'use client'

import { use, useEffect, useRef, useState } from 'react'
import { Honeypot, Turnstile, isTurnstileEnabled } from '@/components/turnstile'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { safeRedirectPath } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CheckCircle, Gift } from 'lucide-react'
import { isReferralCode } from '@/lib/referral-code'
import { Logo } from '@/components/brand/logo'

const schema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email no válido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  accountType: z.enum(['customer', 'business']),
})

type FormData = z.infer<typeof schema>

interface Props {
  searchParams: Promise<{ invite?: string; email?: string; ref?: string; redirectTo?: string }>
}

export default function RegisterPage({ searchParams }: Props) {
  const params = use(searchParams)
  // Invitation tokens are base64url; anything else is ignored.
  const invite = params.invite && /^[A-Za-z0-9_-]{20,100}$/.test(params.invite) ? params.invite : null
  // Referral code from tiqo.es/r/<code> (also kept in a cookie).
  const ref = !invite && isReferralCode(params.ref?.toLowerCase()) ? params.ref!.toLowerCase() : null
  // Came from "Reservar" (or another page that needs an account): go back there after signing up.
  const redirectTo = !invite ? safeRedirectPath(params.redirectTo) : null
  const booking = redirectTo?.startsWith('/negocio/') ?? false
  const [inviterName, setInviterName] = useState<string | null>(null)
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    // Someone booking is a customer, not a shop owner.
    defaultValues: { accountType: booking ? 'customer' : 'business', email: invite ? params.email ?? '' : '' },
  })

  const accountType = watch('accountType')

  // Anti-spam: hidden honeypot, minimum fill time and (optional) Turnstile.
  const [honeypot, setHoneypot] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)
  const openedAt = useRef(0)
  useEffect(() => { openedAt.current = Date.now() }, [])

  useEffect(() => {
    if (!ref) return
    createClient()
      .rpc('referral_inviter_name', { p_code: ref })
      .then(({ data }) => setInviterName((data as string | null) ?? null))
  }, [ref])

  const onSubmit = async (data: FormData) => {
    setServerError(null)
    if (honeypot) {
      setSuccess(true) // pretend it worked; bots get no signal
      return
    }
    if (Date.now() - openedAt.current < 2500) {
      setServerError('Has ido muy rápido. Espera un segundo y vuelve a intentarlo.')
      return
    }
    if (isTurnstileEnabled && !captchaToken) {
      setServerError('Completa la verificación de seguridad.')
      return
    }
    const supabase = createClient()

    const invitePath = invite ? `/invitacion/${invite}` : redirectTo
    const { data: signUpData, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          full_name: data.name,
          account_type: invite ? 'business' : data.accountType,
          // Survives confirming the email on another device (the cookie wouldn't).
          ...(ref ? { referral_code: ref } : {}),
        },
        emailRedirectTo: invitePath
          ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(invitePath)}`
          : `${window.location.origin}/auth/callback`,
        ...(captchaToken ? { captchaToken } : {}),
      },
    })

    if (error) {
      setServerError(error.message)
      // Turnstile tokens are single-use: get a fresh one for the next try.
      setCaptchaToken(null)
      setCaptchaKey((k) => k + 1)
      return
    }

    // Email confirmation disabled: there is already a session.
    if (invitePath && signUpData.session) {
      router.push(invitePath)
      return
    }

    setSuccess(true)
  }

  if (success) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <CheckCircle className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900">¡Revisa tu email!</h1>
          <p className="mt-2 text-zinc-500">
            Te hemos enviado un enlace de confirmación. Haz clic en él para activar tu cuenta.
          </p>
          <Link href={redirectTo ? `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}` : '/auth/login'} className="mt-6 block text-sm font-medium text-zinc-900 hover:underline">
            Volver al inicio de sesión
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <Logo size="md" />
          </Link>
          <h1 className="text-2xl font-bold text-zinc-900">{invite ? 'Únete a tu equipo' : booking ? 'Crea tu cuenta para reservar' : 'Crea tu cuenta'}</h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            {invite
              ? 'Crea tu cuenta para ver tu agenda y tus citas'
              : booking
                ? 'Es gratis y tardas un minuto. Así podrás ver, cambiar o cancelar tus citas.'
                : 'Empieza gratis, sin tarjeta de crédito'}
          </p>
        </div>

        {ref && (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <Gift className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p>
              {inviterName ? <><b>{inviterName}</b> te ha invitado a Tiqo.</> : 'Vienes invitado a Tiqo.'}{' '}
              Al crear tu negocio tendrás <b>2 meses de prueba gratis</b> en vez de 1.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
          {/* Account type selector */}
          <div className={`mb-5 grid-cols-2 gap-2 rounded-xl bg-zinc-50 p-1 ${invite ? 'hidden' : 'grid'}`}>
            <button
              type="button"
              onClick={() => setValue('accountType', 'business')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                accountType === 'business'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              Negocio
            </button>
            <button
              type="button"
              onClick={() => setValue('accountType', 'customer')}
              className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                accountType === 'customer'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              Cliente
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="relative space-y-4">
            <Input
              label="Nombre completo"
              placeholder="Tu nombre"
              autoComplete="name"
              {...register('name')}
              error={errors.name?.message}
            />
            <Input
              label="Email"
              type="email"
              placeholder="tu@email.com"
              autoComplete="email"
              {...register('email')}
              error={errors.email?.message}
            />
            <Input
              label="Contraseña"
              type="password"
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
              {...register('password')}
              error={errors.password?.message}
            />

            {serverError && (
              <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                {serverError}
              </p>
            )}

            <Honeypot value={honeypot} onChange={setHoneypot} />
            <Turnstile key={captchaKey} onToken={setCaptchaToken} />

            <Button type="submit" fullWidth loading={isSubmitting} size="lg" className="mt-2">
              {invite ? 'Crear mi cuenta' : accountType === 'business' ? 'Crear cuenta de negocio' : 'Crear cuenta'}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-zinc-500">
            Al registrarte aceptas nuestros{' '}
            <Link href="/legal/terminos" className="underline">Términos</Link> y{' '}
            <Link href="/legal/privacidad" className="underline">Política de privacidad</Link>.
          </p>
        </div>

        <p className="mt-5 text-center text-sm text-zinc-500">
          ¿Ya tienes cuenta?{' '}
          <Link
            href={invite || redirectTo
              ? `/auth/login?redirectTo=${encodeURIComponent(invite ? `/invitacion/${invite}` : redirectTo!)}`
              : '/auth/login'}
            className="font-medium text-zinc-900 hover:underline"
          >
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
