import Link from 'next/link'
import { Gift } from 'lucide-react'

export interface LoyaltyCard {
  business_id: string
  business_name: string
  business_slug: string
  visits: number
  needed: number
  reward: string
  rewards_available: number
}

/** Stamp cards ("●●●●○○○○○○ 4/10") in Mis citas. */
export function LoyaltyCards({ cards }: { cards: LoyaltyCard[] }) {
  if (cards.length === 0) return null
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500">Tus tarjetas de puntos</h2>
      <div className="space-y-3">
        {cards.map((c) => (
          <div key={c.business_id} className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/negocio/${c.business_slug}`} className="truncate font-semibold text-zinc-900 hover:underline">{c.business_name}</Link>
              <span className="shrink-0 text-sm font-bold tabular-nums text-zinc-900">{c.visits}/{c.needed}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`${c.visits} de ${c.needed} visitas`}>
              {Array.from({ length: c.needed }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${
                    i < c.visits ? 'bg-amber-400 text-zinc-950' : i === c.needed - 1 ? 'border-2 border-dashed border-amber-300 text-amber-500' : 'bg-zinc-100 text-zinc-400'
                  }`}
                >
                  {i === c.needed - 1 && i >= c.visits ? <Gift className="h-3.5 w-3.5" /> : i + 1}
                </span>
              ))}
            </div>
            {c.rewards_available > 0 ? (
              <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                <Gift className="h-4 w-4" /> ¡Tienes premio! {c.reward}. Dilo en tu próxima visita.
              </p>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Te faltan {c.needed - c.visits} visitas para: <span className="font-medium text-zinc-700">{c.reward}</span></p>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
