import type { Metadata } from 'next'
import { SEO_PAGES } from '@/lib/seo-pages'
import { SeoLanding } from '@/components/directory/seo-landing'

const page = SEO_PAGES['guia-reservas-online-barberia']

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: '/guia-reservas-online-barberia' },
  openGraph: { title: page.title, description: page.description },
}

export default function Page() {
  return <SeoLanding page={page} />
}
