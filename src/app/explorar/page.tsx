import type { Metadata } from 'next'
import { getSessionUser } from '@/lib/supabase/server'
import { getExploreBusinesses } from '@/lib/explore'
import { CustomerNav } from '@/components/customer/customer-nav'
import { BusinessGrid } from './business-grid'

export const metadata: Metadata = {
  title: 'Explorar barberías y peluquerías',
  description: 'Busca barberías, peluquerías y centros de belleza y reserva tu cita online en segundos, a cualquier hora.',
  alternates: { canonical: '/explorar' },
}

// Public: anyone can browse. An account is only needed to book.
export default async function ExplorarPage() {
  const [user, businesses] = await Promise.all([getSessionUser(), getExploreBusinesses()])

  const firstName = user
    ? (user.user_metadata?.full_name as string)?.split(' ')[0] ?? user.email?.split('@')[0] ?? null
    : null
  const userName = user ? user.user_metadata?.full_name ?? user.email : null

  return (
    <div className="min-h-dvh bg-[#f5f5f4]">
      <CustomerNav userName={userName} loggedIn={Boolean(user)} />

      {/* Hero */}
      <div className="bg-white">
        <div className="mx-auto max-w-5xl px-4 pt-10 pb-8 sm:pt-14 sm:pb-10">
          {firstName && (
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-2">
              Hola, {firstName}
            </p>
          )}
          <h1 className="text-3xl font-black text-zinc-900 sm:text-4xl leading-tight tracking-tight">
            ¿Qué necesitas<br className="sm:hidden" /> hoy?
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Reserva en segundos, sin llamadas ni esperas.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-5xl px-4 py-8">
        <BusinessGrid businesses={businesses} />
      </div>
    </div>
  )
}
