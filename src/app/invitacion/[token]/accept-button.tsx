'use client'

import { useState, useTransition } from 'react'
import { acceptInvitation } from './actions'

export function AcceptInvitationButton({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          const result = await acceptInvitation(token)
          if (result?.error) setError(result.error)
        })}
        className="w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-60"
      >
        {pending ? 'Uniéndote…' : 'Aceptar y ver mi agenda'}
      </button>
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  )
}
