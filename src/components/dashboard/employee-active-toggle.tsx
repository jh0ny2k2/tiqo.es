'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function EmployeeActiveToggle({ employeeId, isActive }: { employeeId: string; isActive: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const toggle = () => startTransition(async () => {
    setError(null)
    const { error: updateError } = await createClient()
      .from('employees')
      .update({ is_active: !isActive })
      .eq('id', employeeId)
    if (updateError) {
      // The DB trigger enforces the trial limit of 1 active professional.
      setError(updateError.message.replace(/^PLAN_LIMIT:\s*/, ''))
      return
    }
    router.refresh()
  })

  return (
    <div className="flex-1">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
          isActive ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
        }`}
      >
        {isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        {isActive ? 'Desactivar' : 'Activar'}
      </button>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  )
}
