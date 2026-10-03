import Link from 'next/link'
import { Lock, ArrowRight } from 'lucide-react'
import { FEATURE_PLAN, PLANS, type Feature } from '@/lib/plans'

interface Props {
  feature: Feature
  title: string
  description: string
  compact?: boolean
}

export function UpgradeCard({ feature, title, description, compact = false }: Props) {
  const plan = PLANS[FEATURE_PLAN[feature]]

  return (
    <div className={`rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white ${compact ? 'p-4' : 'p-6'}`}>
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100">
          <Lock className="h-4 w-4 text-amber-600" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-zinc-900">{title}</p>
            <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-white">
              {plan.name}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-500">{description}</p>
          <Link
            href="/dashboard/billing"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 hover:gap-2 transition-all"
          >
            Mejorar a {plan.name}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
