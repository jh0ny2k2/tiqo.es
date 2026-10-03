'use client'

import { useState, useTransition } from 'react'
import { KeyRound, Copy, Check, Trash2, Plus, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'
import { createApiKey, revokeApiKey } from '@/app/dashboard/api/actions'

interface KeyRow {
  id: string
  name: string
  key_prefix: string
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
}

export function ApiKeysManager({ keys }: { keys: KeyRow[] }) {
  const [name, setName] = useState('')
  const [newKey, setNewKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const create = () => {
    setError(null)
    startTransition(async () => {
      const res = await createApiKey(name)
      if (res.error) setError(res.error)
      else {
        setNewKey(res.key ?? null)
        setName('')
      }
    })
  }

  const copy = async () => {
    if (!newKey) return
    await navigator.clipboard.writeText(newKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const active = keys.filter((k) => !k.revoked_at)

  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <p className="font-semibold text-zinc-900">Claves de API</p>
      <p className="mt-1 text-sm text-zinc-500">Cada clave da acceso completo a las citas de este local. No la compartas ni la pongas en código público.</p>

      {newKey && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
            <AlertTriangle className="h-4 w-4" />
            Copia la clave ahora: no volverás a verla
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-xs text-zinc-900 ring-1 ring-emerald-200">{newKey}</code>
            <button
              type="button"
              onClick={copy}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copiada' : 'Copiar'}
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre (ej. Web, Zapier)"
          maxLength={60}
          className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-zinc-400 focus:outline-none"
        />
        <Button type="button" onClick={create} loading={pending}>
          <Plus className="mr-1.5 h-4 w-4" />
          Crear clave
        </Button>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      <div className="mt-5 divide-y divide-zinc-50">
        {active.length === 0 && (
          <p className="py-6 text-center text-sm text-zinc-400">Aún no has creado ninguna clave</p>
        )}
        {active.map((k) => (
          <div key={k.id} className="flex items-center gap-3 py-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100">
              <KeyRound className="h-4 w-4 text-zinc-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-900">{k.name}</p>
              <p className="text-xs text-zinc-400">
                <code>{k.key_prefix}…</code> · creada {formatDate(k.created_at, 'd MMM yyyy')}
                {k.last_used_at ? ` · último uso ${formatDate(k.last_used_at, 'd MMM, HH:mm')}` : ' · sin usar'}
              </p>
            </div>
            {confirmId === k.id ? (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startTransition(async () => { await revokeApiKey(k.id); setConfirmId(null) })}
                  className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Revocar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmId(null)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmId(k.id)}
                className="shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                aria-label={`Revocar ${k.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
