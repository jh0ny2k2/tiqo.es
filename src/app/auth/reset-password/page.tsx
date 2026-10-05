'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { AuthShell } from '@/components/auth/auth-shell'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (password !== confirm) return setError('Las contraseñas no coinciden.')

    setLoading(true)
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setLoading(false)
      return setError('El enlace ha caducado o ya se usó. Pide uno nuevo.')
    }
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (updateError) {
      return setError(updateError.message.includes('different')
        ? 'La nueva contraseña debe ser distinta de la anterior.'
        : 'No se pudo cambiar la contraseña. Pide un enlace nuevo e inténtalo otra vez.')
    }
    setDone(true)
    setTimeout(() => router.push('/dashboard'), 1500)
  }

  if (done) {
    return (
      <AuthShell title="Contraseña actualizada">
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <p className="mt-3 text-sm text-zinc-600">Ya puedes usar tu nueva contraseña. Te llevamos a tu cuenta…</p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Crea una contraseña nueva"
      subtitle="Elige una que no uses en otras webs"
      footer={<Link href="/auth/forgot-password" className="font-medium text-zinc-900 hover:underline">Pedir otro enlace</Link>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Nueva contraseña" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Input label="Repite la contraseña" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
            {error}{' '}
            {error.includes('caducado') && <Link href="/auth/forgot-password" className="font-semibold underline">Pedir enlace</Link>}
          </p>
        )}
        <Button type="submit" fullWidth size="lg" loading={loading}>Guardar contraseña</Button>
      </form>
    </AuthShell>
  )
}
