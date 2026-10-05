import type { MetadataRoute } from 'next'

const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private or session-only areas: nothing useful for search engines.
      disallow: ['/dashboard', '/api/', '/mi-cuenta', '/auth/', '/invitacion/', '/explorar', '/negocio/*/reservar'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  }
}
