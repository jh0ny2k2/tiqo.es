'use client'

import { useEffect, useState, useTransition } from 'react'
import { Gift, Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Card { enabled: boolean; visits: number; needed: number; reward: string; rewards_available: number }

/** Loyalty card of the customer in the appointment detail (staff). */
export function LoyaltyBadge({ customerId, appointmentId }: { customerId: string; appointmentId: string }) {
  const [card, setCard] = useState<Card | null>(null)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    createClient().rpc('customer_loyalty', { p_customer_id: customerId }).then(({ data }) => {
      const row = (Array.isArray(data) ? data[0] : data) as Card | null
      if (!cancelled) setCard(row)
    })
    return () => { cancelled = true }
  }, [customerId])

  if (!card?.enabled) return null

  const redeem = () => startTransition(async () => {
    setError(null)
    const supabase = createClient()
    const { error: e } = await supabase.rpc('redeem_loyalty_reward', { p_customer_id: customerId, p_appointment_id: appointmentId })
    if (e) return setError(e.message.replace(/^NO_REWARD:\s*/, ''))
    const { data } = await supabase.rpc('customer_loyalty', { p_customer_id: customerId })
    setCard((Array.isArray(data) ? data[0] : data) as Card)
  })

  if (card.rewards_available > 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-amber-50 px-3 py-2.5 ring-1 ring-amber-200">
        <Gift className="h-5 w-5 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-900">Tiene premio: {card.reward}</p>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <button type="button" onClick={redeem} disabled={pending} className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-60">
          {pending ? 'Canjeando…' : 'Canjear'}
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 text-xs text-zinc-600" title={`Cada ${card.needed} visitas: ${card.reward}`}>
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      <span><b className="text-zinc-900">{card.visits}/{card.needed}</b> visitas · le faltan {card.needed - card.visits} para {card.reward.toLowerCase()}</span>
    </div>
  )
}
