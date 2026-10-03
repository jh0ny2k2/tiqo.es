import { requireOwner } from '@/lib/business'
import { PLANS, hasFeature } from '@/lib/plans'
import { UpgradeCard } from '@/components/dashboard/upgrade-card'
import { NewLocationForm } from '@/components/dashboard/new-location-form'

export default async function NewLocationPage() {
  const { plan, memberships } = await requireOwner()
  const owned = memberships.filter((m) => m.role === 'owner').length
  const max = PLANS.business.maxLocations

  return (
    <div className="max-w-xl space-y-5 pb-24 lg:pb-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Nuevo local</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Cada local tiene su propia página, agenda, equipo y servicios. Tu plan Business cubre hasta {max}.
        </p>
      </div>

      {!hasFeature(plan.plan, 'multi_location') ? (
        <UpgradeCard
          feature="multi_location"
          title="Gestiona varios locales"
          description="Abre hasta 3 locales con una sola cuenta y cambia entre ellos desde el menú."
        />
      ) : owned >= max ? (
        <div className="rounded-2xl border border-zinc-100 bg-white p-6 text-sm text-zinc-600 shadow-sm">
          Ya tienes {owned} locales, el máximo del plan Business. Si necesitas más, escríbenos y lo vemos.
        </div>
      ) : (
        <NewLocationForm />
      )}
    </div>
  )
}
