import { getCurrentBusiness } from '@/lib/business'
import { DashboardSidebar } from '@/components/dashboard/sidebar'
import { DashboardHeader } from '@/components/dashboard/header'
import { PlanGate } from '@/components/dashboard/plan-gate'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, business, role, memberships, plan } = await getCurrentBusiness()

  return (
    <div className="flex h-dvh overflow-hidden bg-[#f6f6f7]">
      <DashboardSidebar
        business={business}
        role={role}
        plan={plan}
        locations={memberships.map((m) => m.business)}
      />
      <div className="flex flex-1 flex-col overflow-hidden">
        <DashboardHeader user={user} business={business} />
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 max-w-[1400px] w-full mx-auto">
          <PlanGate locked={plan.expired} isOwner={role === 'owner'}>
            {children}
          </PlanGate>
        </main>
      </div>
    </div>
  )
}
