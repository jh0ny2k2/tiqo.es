'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Turnstile, isTurnstileEnabled } from '@/components/turnstile'
import { AuthShell } from '@/components/auth/auth-shell'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaKey, setCaptchaKey] = useState(0)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Escribe un email válido.')
      return
    }
    if (isTurnstileEnabled && !captchaToken) {
      setError('Completa la verificación de seguridad.')
      return
    }
    setLoading(true)
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/auth/reset-password')}`,
      ...(captchaToken ? { captchaToken } : {}),
    })
    setLoading(false)
    if (resetError && resetError.status === 429) {
      setError('Has pedido demasiados enlaces. Espera unos minutos y vuelve a intentarlo.')
      setCaptchaKey((k) => k + 1)
      return
    }
    // Same message whether the account exists or not, so emails can't be probed.
    setSent(true)
  }

  if (sent) {
    return (
      <AuthShell title="Revisa tu email" footer={<Link href="/auth/login" className="font-medium text-zinc-900 hover:underline">Volver a iniciar sesión</Link>}>
        <div className="text-center">
          <MailCheck className="mx-auto h-10 w-10 text-emerald-500" />
          <p className="mt-3 text-sm text-zinc-600">
            Si existe una cuenta con <strong>{email}</strong>, te hemos enviado un enlace para crear una contraseña nueva.
            Mira también en la carpeta de spam.
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="¿Has olvidado tu contraseña?"
      subtitle="Te enviamos un enlace para crear una nueva"
      footer={<>¿La recuerdas? <Link href="/auth/login" className="font-medium text-zinc-900 hover:underline">Inicia sesión</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">{error}</p>}
        <Turnstile key={captchaKey} onToken={setCaptchaToken} />
        <Button type="submit" fullWidth size="lg" loading={loading}>Enviar enlace</Button>
      </form>
    </AuthShell>
  )
}
