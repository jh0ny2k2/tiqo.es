'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Award, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Props {
  businessId: string
  enabled: boolean
  visits: number
  reward: string
}

const field = 'rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm focus:border-zinc-400 focus:outline-none'

export function LoyaltySettings({ businessId, enabled: initialEnabled, visits: initialVisits, reward: initialReward }: Props) {
  const router = useRouter()
  const [enabled, setEnabled] = useState(initialEnabled)
  const [visits, setVisits] = useState(String(initialVisits))
  const [reward, setReward] = useState(initialReward)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const save = () => startTransition(async () => {
    setError(null)
    const n = parseInt(visits, 10)
    if (!(n >= 3 && n <= 50)) return setError('Las visitas tienen que estar entre 3 y 50.')
    if (reward.trim().length < 2) return setError('Escribe el premio.')
    const { error: updateError } = await createClient()
      .from('businesses')
      .update({ loyalty_enabled: enabled, loyalty_visits: n, loyalty_reward: reward.trim().slice(0, 80) })
      .eq('id', businessId)
    if (updateError) return setError('No se pudo guardar. Inténtalo de nuevo.')
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
    router.refresh()
  })

  return (
    <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-semibold text-zinc-900"><Award className="h-4 w-4 text-amber-500" /> Programa de puntos</p>
          <p className="mt-0.5 text-sm text-zinc-500">Premia a tus clientes fieles: cada X visitas, un regalo. Las visitas se cuentan solas.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Activar programa de puntos"
          onClick={() => setEnabled(!enabled)}
          className={cn('h-6 w-11 shrink-0 rounded-full transition-colors', enabled ? 'bg-zinc-900' : 'bg-zinc-200')}
        >
          <span className={cn('mx-0.5 block h-5 w-5 rounded-full bg-white shadow transition-transform', enabled ? 'translate-x-5' : 'translate-x-0')} />
        </button>
      </div>

      <div className={cn('mt-4 space-y-3', !enabled && 'opacity-50')}>
        <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-700">
          <span>Cada</span>
          <input type="number" min={3} max={50} value={visits} disabled={!enabled} onChange={(e) => setVisits(e.target.value)} className={cn(field, 'w-20 text-center')} aria-label="Visitas necesarias" />
          <span>visitas, el cliente gana:</span>
        </div>
        <input value={reward} disabled={!enabled} maxLength={80} onChange={(e) => setReward(e.target.value)} placeholder="Un corte gratis" className={cn(field, 'w-full')} aria-label="Premio" />
        <p className="text-xs text-zinc-500">
          Cuentan las citas a las que el cliente ha venido (las canceladas y las de “no vino” no). Cuando tenga el premio lo verás en su cita, con un botón para canjearlo.
        </p>
      </div>

      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex justify-end">
        <Button type="button" onClick={save} loading={pending} className={saved ? 'bg-emerald-600 hover:bg-emerald-600' : ''}>
          {saved ? <><Check className="mr-1.5 h-4 w-4" /> Guardado</> : 'Guardar'}
        </Button>
      </div>
    </div>
  )
}
