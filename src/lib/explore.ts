import 'server-only'
import { unstable_cache } from 'next/cache'
import { createPublicClient } from '@/lib/supabase/public'

export interface ExploreBusiness {
  id: string
  name: string
  slug: string
  city: string | null
  address: string | null
  description: string | null
  category: string
  logo_url: string | null
  cover_url: string | null
  avg_rating: number | null
  review_count: number
  service_count: number
}

/**
 * Businesses for /explorar. Same for every visitor, so it's cached for a
 * minute instead of hitting the database (an ocean away) on every visit.
 */
export const getExploreBusinesses = unstable_cache(
  async (): Promise<ExploreBusiness[]> => {
    const { data } = await createPublicClient()
      .from('businesses')
      .select('id, name, slug, city, address, description, category, logo_url, cover_url, services(id, is_active), reviews(rating)')
      .eq('is_active', true)
      .order('name')

    type Row = Omit<ExploreBusiness, 'avg_rating' | 'review_count' | 'service_count'> & {
      services: { is_active: boolean }[] | null
      reviews: { rating: number }[] | null
    }
    return ((data ?? []) as Row[]).map(({ services, reviews, ...b }) => {
      const ratings = (reviews ?? []).map((r) => r.rating)
      return {
        ...b,
        name: b.name.trim(),
        avg_rating: ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null,
        review_count: ratings.length,
        service_count: (services ?? []).filter((s) => s.is_active).length,
      }
    })
  },
  ['explore-businesses'],
  { revalidate: 60, tags: ['businesses'] },
)
