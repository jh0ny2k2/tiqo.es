import type { MetadataRoute } from 'next'
import { HELP_ARTICLES } from '@/lib/help-articles'
import { LEGAL_LINKS } from '@/lib/legal'
import { createPublicClient } from '@/lib/supabase/public'
import { loadDirectory } from '@/lib/directory'
import { SEO_PAGE_LIST } from '@/lib/seo-pages'

export const revalidate = 3600

const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const places = await loadDirectory()
  const { data: businesses } = await createPublicClient()
    .from('businesses')
    .select('slug, updated_at')
    .eq('is_active', true)

  return [
    { url: `${BASE}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/ayuda`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${BASE}/contacto`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${BASE}/barberias`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE}/explorar`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    ...SEO_PAGE_LIST.map((p) => ({
      url: `${BASE}/${p.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    ...places.map((p) => ({
      url: `${BASE}/barberias/${p.slug}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
    ...HELP_ARTICLES.map((a) => ({
      url: `${BASE}/ayuda/${a.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...LEGAL_LINKS.map((l) => ({
      url: `${BASE}${l.href}`,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
    ...(businesses ?? []).map((b) => ({
      url: `${BASE}/negocio/${b.slug}`,
      lastModified: b.updated_at ? new Date(b.updated_at) : now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
