'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function ReviewVisibility({ reviewId, isPublic }: { reviewId: string; isPublic: boolean }) {
  const router = useRouter()
  const [error, setError] = useState(false)
  const [pending, startTransition] = useTransition()

  const toggle = () => startTransition(async () => {
    setError(false)
    const { error: updateError } = await createClient().from('reviews').update({ is_public: !isPublic }).eq('id', reviewId)
    if (updateError) return setError(true)
    router.refresh()
  })

  return (
    <div className="text-right">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60"
      >
        {isPublic ? <><EyeOff className="h-3.5 w-3.5" /> Ocultar</> : <><Eye className="h-3.5 w-3.5" /> Mostrar</>}
      </button>
      {error && <p className="text-xs text-red-600">No se pudo cambiar</p>}
    </div>
  )
}
