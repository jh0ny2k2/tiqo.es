import 'server-only'
import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import { slugify } from '@/lib/utils'

export interface DirectoryBusiness {
  id: string
  name: string
  slug: string
  city: string | null
  address: string | null
  description: string | null
  logoUrl: string | null
  coverUrl: string | null
  rating: number | null
  reviews: number
  services: number
}

export interface DirectoryPlace {
  /** URL segment: "granada", "armilla", "san-sebastian". */
  slug: string
  /** As businesses write it: "Granada", "San Sebastián". */
  name: string
  businesses: DirectoryBusiness[]
}

interface Row {
  id: string
  name: string
  slug: string
  city: string | null
  address: string | null
  description: string | null
  logo_url: string | null
  cover_url: string | null
  services: { is_active: boolean }[] | null
  reviews: { rating: number }[] | null
}

const titleCase = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/(^|\s|-)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())

/**
 * Public directory: businesses that can take bookings right now (active,
 * with services and a live plan), grouped by place. "city" is free text like
 * "Armilla, Granada": every comma-separated part gets its own page, so a
 * business in a town also appears under its province.
 */
export const loadDirectory = cache(async (): Promise<DirectoryPlace[]> => {
  const supabase = createPublicClient()
  const { data } = await supabase
    .from('businesses')
    .select('id, name, slug, city, address, description, logo_url, cover_url, services(is_active), reviews(rating)')
    .eq('is_active', true)

  const rows = ((data ?? []) as Row[]).filter((r) => r.city?.trim() && (r.services ?? []).some((s) => s.is_active))
  const plans = await Promise.all(rows.map((r) => supabase.rpc('business_effective_plan', { bid: r.id })))
  const bookable = rows.filter((_, i) => plans[i].data && plans[i].data !== 'expired')

  const places = new Map<string, DirectoryPlace>()
  for (const r of bookable) {
    const ratings = (r.reviews ?? []).map((x) => x.rating)
    const biz: DirectoryBusiness = {
      id: r.id,
      name: r.name.trim(),
      slug: r.slug,
      city: r.city,
      address: r.address,
      description: r.description,
      logoUrl: r.logo_url,
      coverUrl: r.cover_url,
      rating: ratings.length ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10 : null,
      reviews: ratings.length,
      services: (r.services ?? []).filter((s) => s.is_active).length,
    }
    for (const part of r.city!.split(',')) {
      const slug = slugify(part.trim()).replace(/^-+|-+$/g, '')
      if (!slug) continue
      const place = places.get(slug) ?? { slug, name: titleCase(part), businesses: [] }
      if (!place.businesses.some((b) => b.id === biz.id)) place.businesses.push(biz)
      places.set(slug, place)
    }
  }

  for (const p of places.values()) {
    // Best rated (with enough reviews) first, then alphabetical.
    p.businesses.sort((a, b) => (b.rating ?? 0) * Math.min(b.reviews, 5) - (a.rating ?? 0) * Math.min(a.reviews, 5) || a.name.localeCompare(b.name, 'es'))
  }
  return [...places.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'))
})

export async function loadPlace(slug: string): Promise<DirectoryPlace | null> {
  return (await loadDirectory()).find((p) => p.slug === slug) ?? null
}
