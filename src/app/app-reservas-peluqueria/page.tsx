import type { Metadata } from 'next'
import { SEO_PAGES } from '@/lib/seo-pages'
import { SeoLanding } from '@/components/directory/seo-landing'

const page = SEO_PAGES['app-reservas-peluqueria']

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  alternates: { canonical: '/app-reservas-peluqueria' },
  openGraph: { title: page.title, description: page.description },
}

export default function Page() {
  return <SeoLanding page={page} />
}
