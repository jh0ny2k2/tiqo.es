'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { KeyRound, ShieldCheck, Mail, Copy, Check, Lock, Send } from 'lucide-react'
import { inviteEmployee, revokeEmployeeAccess } from '@/app/dashboard/employees/actions'
import { cn } from '@/lib/utils'

interface Props {
  employeeId: string
  employeeEmail: string | null
  hasAccess: boolean
  pendingEmail: string | null
  canInvite: boolean
  isActive: boolean
}

export function EmployeeAccess({ employeeId, employeeEmail, hasAccess, pendingEmail, canInvite, isActive }: Props) {
  const [mode, setMode] = useState<'idle' | 'form' | 'confirmRevoke'>('idle')
  const [email, setEmail] = useState(pendingEmail ?? employeeEmail ?? '')
  const [result, setResult] = useState<{ ok: boolean; message: string; link?: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()

  const invite = () => startTransition(async () => {
    const r = await inviteEmployee(employeeId, email)
    setResult(r)
    if (r.ok) setMode('idle')
  })

  const revoke = () => startTransition(async () => {
    setResult(await revokeEmployeeAccess(employeeId))
    setMode('idle')
  })

  const copy = async () => {
    if (!result?.link) return
    await navigator.clipboard.writeText(result.link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="mt-4 rounded-xl border border-zinc-100 bg-zinc-50/60 p-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Acceso al panel</p>

      {/* Status */}
      {hasAccess ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <ShieldCheck className="h-4 w-4" /> Puede entrar y ver su agenda
        </p>
      ) : pendingEmail ? (
        <p className="flex items-center gap-1.5 text-sm text-amber-700">
          <Mail className="h-4 w-4 shrink-0" />
          <span className="truncate">Invitación pendiente · {pendingEmail}</span>
        </p>
      ) : (
        <p className="text-sm text-zinc-500">Sin acceso. Solo tú ves su agenda.</p>
      )}

      {/* Actions */}
      {mode === 'idle' && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {hasAccess ? (
            <button
              type="button"
              onClick={() => setMode('confirmRevoke')}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              Quitar acceso
            </button>
          ) : !canInvite ? (
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50"
            >
              <Lock className="h-3 w-3 text-amber-500" /> Dar acceso (plan Pro)
            </Link>
          ) : !isActive ? (
            <p className="text-xs text-zinc-500">Activa al empleado para poder invitarle.</p>
          ) : (
            <button
              type="button"
              onClick={() => { setResult(null); setMode('form') }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
            >
              <KeyRound className="h-3 w-3" />
              {pendingEmail ? 'Reenviar invitación' : 'Dar acceso al panel'}
            </button>
          )}
        </div>
      )}

      {mode === 'form' && (
        <div className="mt-2.5 space-y-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@del-empleado.com"
            autoFocus
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={invite}
              disabled={pending || !email}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              <Send className="h-3 w-3" /> {pending ? 'Enviando…' : 'Enviar invitación'}
            </button>
            <button
              type="button"
              onClick={() => setMode('idle')}
              className="rounded-lg px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-white"
            >
              Cancelar
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">Verá solo sus propias citas. Podrás quitarle el acceso cuando quieras.</p>
        </div>
      )}

      {mode === 'confirmRevoke' && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-600">¿Quitarle el acceso? Sus citas se mantienen.</span>
          <button
            type="button"
            onClick={revoke}
            disabled={pending}
            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {pending ? 'Quitando…' : 'Sí, quitar'}
          </button>
          <button type="button" onClick={() => setMode('idle')} className="rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 hover:bg-white">
            No
          </button>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className={cn('mt-2.5 rounded-lg p-2.5 text-xs', result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700')}>
          <p>{result.message}</p>
          {result.link && (
            <div className="mt-2 flex items-center gap-1.5">
              <code className="min-w-0 flex-1 truncate rounded bg-white px-2 py-1 text-[11px] text-zinc-700 ring-1 ring-emerald-200">{result.link}</code>
              <button
                type="button"
                onClick={copy}
                className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-700"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
