import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { CustomerNav } from '@/components/customer/customer-nav'
import { BusinessGrid } from './business-grid'

export default async function ExplorarPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?redirectTo=/explorar')

  const { data: businesses } = await supabase
    .from('businesses')
    .select(`id, name, slug, city, address, description, category, logo_url, cover_url, services(id), reviews(rating)`)
    .eq('is_active', true)
    .order('name')

  const normalized = (businesses ?? []).map((b) => {
    const services = Array.isArray(b.services) ? b.services : []
    const reviews  = Array.isArray(b.reviews)  ? b.reviews  : []
    const avg = reviews.length > 0
      ? reviews.reduce((s: number, r: { rating: number }) => s + r.rating, 0) / reviews.length
      : null
    return {
      id: b.id, name: b.name, slug: b.slug, city: b.city,
      address: b.address, description: b.description,
      category: b.category, logo_url: b.logo_url, cover_url: (b as { cover_url?: string | null }).cover_url ?? null,
      avg_rating: avg, review_count: reviews.length,
      service_count: services.length,
    }
  })

  const firstName = (user.user_metadata?.full_name as string)?.split(' ')[0]
    ?? user.email?.split('@')[0]
    ?? 'ahí'
  const userName = user.user_metadata?.full_name ?? user.email

  return (
    <div className="min-h-dvh bg-[#f5f5f4]">
      <CustomerNav userName={userName} />

      {/* Hero */}
      <div className="bg-white">
        <div className="mx-auto max-w-5xl px-4 pt-10 pb-8 sm:pt-14 sm:pb-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400 mb-2">
            Hola, {firstName}
          </p>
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
        <BusinessGrid businesses={normalized} />
      </div>
    </div>
  )
}
