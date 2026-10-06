'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Sparkles } from 'lucide-react'
import { PLANS, formatPlanPrice, yearlyMonthlyCents, yearlySavingCents, type PlanId } from '@/lib/plans'
import { cn, formatPrice } from '@/lib/utils'

const PLAN_ORDER: PlanId[] = ['free', 'pro', 'business']

/** Landing pricing cards with a Mensual / Anual switch (only if annual prices exist in Stripe). */
export function PricingCards({ yearlyAvailable }: { yearlyAvailable: boolean }) {
  const [yearly, setYearly] = useState(false)

  return (
    <>
      {yearlyAvailable && <div className="mt-8 flex justify-center">
        <div className="inline-flex items-center rounded-xl bg-white p-1 text-sm font-medium shadow-sm ring-1 ring-zinc-200" role="group" aria-label="Forma de pago">
          <button
            type="button"
            aria-pressed={!yearly}
            onClick={() => setYearly(false)}
            className={cn('rounded-lg px-4 py-2 transition-colors', !yearly ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900')}
          >
            Mensual
          </button>
          <button
            type="button"
            aria-pressed={yearly}
            onClick={() => setYearly(true)}
            className={cn('flex items-center gap-1.5 rounded-lg px-4 py-2 transition-colors', yearly ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900')}
          >
            Anual
            <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-bold', yearly ? 'bg-amber-400 text-zinc-900' : 'bg-emerald-100 text-emerald-700')}>
              2 meses gratis
            </span>
          </button>
        </div>
      </div>}

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id]
          const featured = id === 'pro'
          const paid = id !== 'free'
          return (
            <div
              key={id}
              className={cn(
                'relative flex flex-col rounded-3xl p-7',
                featured ? 'bg-zinc-950 text-white shadow-2xl shadow-zinc-900/20 lg:-my-3 lg:py-10' : 'border border-zinc-200 bg-white',
              )}
            >
              {featured && (
                <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-zinc-900">
                  <Sparkles className="h-3 w-3" /> El más elegido
                </span>
              )}
              <p className="text-lg font-bold">{p.name}</p>
              <p className="text-sm text-zinc-500">{p.tagline}</p>
              <p className="mt-6 text-5xl font-black tracking-tight">
                {!paid ? 'Gratis' : (
                  <>
                    {formatPlanPrice(yearly ? p.yearlyPriceCents : p.priceCents)}€
                    <span className="text-base font-medium opacity-60">{yearly ? ' /año' : ' /mes'}</span>
                    <span className="block text-xs font-medium tracking-normal opacity-60">IVA incluido</span>
                  </>
                )}
              </p>
              <p className={cn('mt-1 text-xs', paid && yearly ? (featured ? 'font-semibold text-amber-400' : 'font-semibold text-emerald-600') : 'text-zinc-500')}>
                {!paid
                  ? 'Durante 30 días'
                  : yearly
                    ? `${formatPrice(yearlyMonthlyCents(p))}/mes · ahorras ${formatPrice(yearlySavingCents(p))} al año`
                    : 'Se renueva cada mes · cancela cuando quieras'}
              </p>
              <ul className="mt-7 flex-1 space-y-3">
                {p.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2.5 text-sm">
                    <Check className={cn('mt-0.5 h-4 w-4 shrink-0', featured ? 'text-amber-400' : 'text-emerald-500')} />
                    <span className={featured ? 'text-zinc-300' : 'text-zinc-600'}>{h}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/auth/register"
                className={cn(
                  'mt-8 block rounded-xl py-3 text-center text-sm font-semibold transition-colors',
                  featured ? 'bg-white text-zinc-900 hover:bg-zinc-100' : 'bg-zinc-900 text-white hover:bg-zinc-700',
                )}
              >
                {id === 'free' ? 'Empezar prueba gratis' : `Probar gratis y elegir ${p.name}`}
              </Link>
            </div>
          )
        })}
      </div>
    </>
  )
}
