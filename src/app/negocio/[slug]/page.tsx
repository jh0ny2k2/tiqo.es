import { notFound } from 'next/navigation'
import Link from 'next/link'
import { PoweredByTiqo } from '@/components/powered-by-tiqo'
import { BusinessMap } from '@/components/business-map'
import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import { MapPin, Phone, Mail, Clock, Star, ChevronRight, Scissors, Award } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ShareButton } from '@/components/share-button'
import { Avatar } from '@/components/ui/avatar'
import { formatPrice, formatDuration, getDayName } from '@/lib/utils'
import type { Metadata } from 'next'
import { Logo } from '@/components/brand/logo'

interface Props {
  params: Promise<{ slug: string }>
}

// Cached and regenerated at most once a minute; owners' edits show up within 60 s.
export const revalidate = 60

export function generateStaticParams() {
  return []
}

const getPublicBusiness = cache(async (slug: string) => {
  const { data } = await createPublicClient()
    .from('businesses')
    .select(`
      *,
      business_hours(*),
      employees(*, employee_services(service_id)),
      services(*)
    `)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  return data
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const data = await getPublicBusiness(slug)
  if (!data) return { title: 'Negocio no encontrado' }
  const description = data.description
    || `Reserva tu cita online en ${data.name}${data.city ? `, ${data.city}` : ''}. Elige servicio, profesional y hora en menos de un minuto.`
  const image = data.cover_url || data.logo_url
  return {
    title: `${data.name}${data.city ? ` · ${data.city}` : ''} — Reserva tu cita`,
    description,
    alternates: { canonical: `/negocio/${slug}` },
    openGraph: {
      title: `${data.name} — Reserva tu cita online`,
      description,
      url: `/negocio/${slug}`,
      ...(image ? { images: [{ url: image }] } : {}),
    },
  }
}

export default async function BusinessPublicPage({ params }: Props) {
  const { slug } = await params
  const supabase = createPublicClient()
  const business = await getPublicBusiness(slug)

  if (!business) notFound()

  const [{ data: reviews }, { data: effectivePlan }, { data: ratingRows }] = await Promise.all([
    supabase
      .from('reviews')
      .select('rating, comment, created_at, author_name')
      .eq('business_id', business.id)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.rpc('business_effective_plan', { bid: business.id }),
    supabase.rpc('business_rating', { bid: business.id }),
  ])

  const publicUrl = `${(process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')}/negocio/${slug}`

  const brandColor: string | null =
    (effectivePlan === 'pro' || effectivePlan === 'business') && business.brand_color ? business.brand_color : null
  const brandStyle = brandColor ? { backgroundColor: brandColor, borderColor: brandColor } : undefined

  // Average over all public reviews; the list below only shows the latest ones.
  const rating = (ratingRows as { avg_rating: number | null; review_count: number }[] | null)?.[0]
  const reviewCount = rating?.review_count ?? 0
  const avgRating = reviewCount > 0 && rating?.avg_rating != null
    ? Number(rating.avg_rating).toFixed(1).replace('.', ',')
    : null

  // Structured data (schema.org) so Google can show stars, hours and address.
  const DAY_SCHEMA = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: business.name,
    url: publicUrl,
    ...(business.description ? { description: business.description } : {}),
    ...(business.logo_url || business.cover_url ? { image: business.cover_url ?? business.logo_url } : {}),
    ...(business.phone ? { telephone: business.phone } : {}),
    ...(business.address || business.city ? {
      address: {
        '@type': 'PostalAddress',
        ...(business.address ? { streetAddress: business.address } : {}),
        ...(business.city ? { addressLocality: business.city } : {}),
        addressCountry: business.country || 'ES',
      },
    } : {}),
    openingHoursSpecification: (business.business_hours ?? [])
      .filter((h: { is_closed: boolean }) => !h.is_closed)
      .map((h: { day_of_week: number; open_time: string; close_time: string }) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: DAY_SCHEMA[h.day_of_week],
        opens: h.open_time.slice(0, 5),
        closes: h.close_time.slice(0, 5),
      })),
    ...(reviewCount > 0 && rating?.avg_rating != null ? {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(rating.avg_rating), reviewCount, bestRating: 5, worstRating: 1 },
    } : {}),
    potentialAction: { '@type': 'ReserveAction', target: `${publicUrl}/reservar` },
  }

  const sortedHours = [...(business.business_hours ?? [])].sort(
    (a, b) => a.day_of_week - b.day_of_week
  )

  const activeServices = (business.services ?? []).filter((s: { is_active: boolean }) => s.is_active)
  const activeEmployees = (business.employees ?? []).filter((e: { is_active: boolean }) => e.is_active)

  return (
    <div className="min-h-dvh bg-zinc-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      {/* Top nav */}
      <nav className="sticky top-0 z-40 border-b border-zinc-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-1.5">
            <Logo size="sm" />
          </Link>
          <Link href={`/negocio/${slug}/reservar`}>
            <Button size="sm" variant="outline">Reservar cita</Button>
          </Link>
        </div>
      </nav>

      {/* Cover */}
      <div className="relative h-52 sm:h-64 overflow-hidden">
        {business.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={business.cover_url}
            alt={`${business.name} portada`}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: brandColor
                ? `linear-gradient(135deg, ${brandColor} 0%, color-mix(in srgb, ${brandColor} 60%, white) 100%)`
                : 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
            }}
          >
            <svg className="absolute inset-0 h-full w-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="cover-dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
                  <circle cx="1.5" cy="1.5" r="1.5" fill="white" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#cover-dots)" />
            </svg>
          </div>
        )}
      </div>

      {/* Profile bar — white strip, logo overlaps cover */}
      <div className="border-b border-zinc-100 bg-white">
        <div className="mx-auto max-w-5xl px-4">
          {/* Logo row */}
          <div className="flex items-end gap-4 -translate-y-10">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-white bg-white shadow-lg sm:h-24 sm:w-24">
              {business.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={business.logo_url} alt={business.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-zinc-100">
                  <Scissors className="h-8 w-8 text-zinc-500" />
                </div>
              )}
            </div>
          </div>

          {/* Name + meta + CTA */}
          <div className="flex items-start justify-between gap-4 -mt-6 pb-5">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">{business.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                {avgRating && (
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-semibold text-zinc-700">{avgRating}</span>
                    <span className="text-sm text-zinc-500">({reviewCount} reseña{reviewCount !== 1 ? 's' : ''})</span>
                  </div>
                )}
                {business.city && (
                  <div className="flex items-center gap-1 text-sm text-zinc-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {business.city}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-1 flex shrink-0 flex-col-reverse items-end gap-2 sm:flex-row sm:items-center">
              <ShareButton url={publicUrl} title={business.name} slug={slug} className="py-1.5" />
              <Link href={`/negocio/${slug}/reservar`}>
                <Button size="sm" style={brandStyle}>Reservar cita</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-5xl gap-6 px-4 py-8 lg:grid lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Description */}
          {business.description && (
            <section className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold text-zinc-900">Sobre nosotros</h2>
              <p className="text-sm leading-relaxed text-zinc-600">{business.description}</p>
            </section>
          )}

          {/* Services */}
          {activeServices.length > 0 && (
            <section className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold text-zinc-900">Servicios</h2>
              <div className="divide-y divide-zinc-50">
                {activeServices.map((service: { id: string; name: string; description: string | null; price: number; duration_minutes: number }) => (
                  <Link
                    key={service.id}
                    href={`/negocio/${slug}/reservar?service=${service.id}`}
                    className="flex items-center justify-between py-3.5 hover:bg-zinc-50 -mx-5 px-5 transition-colors"
                  >
                    <div className="flex-1 min-w-0 pr-4">
                      <p className="font-medium text-zinc-900">{service.name}</p>
                      {service.description && (
                        <p className="mt-0.5 text-sm text-zinc-500 truncate">{service.description}</p>
                      )}
                      <p className="mt-1 text-xs text-zinc-500">
                        <Clock className="inline h-3 w-3 mr-1" />
                        {formatDuration(service.duration_minutes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-zinc-900">{formatPrice(service.price)}</span>
                      <ChevronRight className="h-4 w-4 text-zinc-300" />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Employees */}
          {activeEmployees.length > 0 && (
            <section className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold text-zinc-900">Nuestros profesionales</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {activeEmployees.map((emp: { id: string; name: string; bio: string | null; avatar_url: string | null }) => (
                  <div key={emp.id} className="flex items-start gap-3 rounded-xl border border-zinc-100 p-3">
                    <Avatar src={emp.avatar_url} name={emp.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-zinc-900">{emp.name}</p>
                      {emp.bio && (
                        <p className="mt-0.5 text-xs text-zinc-500 leading-relaxed line-clamp-2">{emp.bio}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          {reviews && reviews.length > 0 && (
            <section className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold text-zinc-900">Reseñas</h2>
                {avgRating && (
                  <div className="flex items-center gap-1.5">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= Math.round(Number(rating?.avg_rating))
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-zinc-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-semibold text-zinc-900">{avgRating}</span>
                  </div>
                )}
              </div>
              <div className="space-y-3">
                {reviews.map((review, i) => (
                  <div key={i} className="rounded-xl bg-zinc-50 p-3.5">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-sm font-medium text-zinc-900">
                        {review.author_name ?? 'Cliente'}
                      </span>
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3.5 w-3.5 ${
                              star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="text-sm text-zinc-600 leading-relaxed">{review.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <div className="mt-6 space-y-5 lg:mt-0">
          {/* Contact */}
          <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
            <h3 className="mb-4 font-semibold text-zinc-900">Información</h3>
            <div className="space-y-3 text-sm">
              {business.address && (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 text-zinc-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                    <span>{business.address}{business.city && `, ${business.city}`}</span>
                  </div>
                  <BusinessMap name={business.name} address={[business.address, business.city].filter(Boolean).join(', ')} />
                </div>
              )}
              {business.phone && (
                <a href={`tel:${business.phone}`} className="flex items-center gap-2.5 text-zinc-600 hover:text-zinc-900">
                  <Phone className="h-4 w-4 shrink-0 text-zinc-500" />
                  {business.phone}
                </a>
              )}
              {business.email && (
                <a href={`mailto:${business.email}`} className="flex items-center gap-2.5 text-zinc-600 hover:text-zinc-900">
                  <Mail className="h-4 w-4 shrink-0 text-zinc-500" />
                  {business.email}
                </a>
              )}
            </div>
          </div>

          {/* Hours */}
          {sortedHours.length > 0 && (
            <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
              <h3 className="mb-4 font-semibold text-zinc-900">Horario</h3>
              <div className="space-y-2 text-sm">
                {sortedHours.map((hour) => (
                  <div key={hour.day_of_week} className="flex items-center justify-between">
                    <span className="text-zinc-600">{getDayName(hour.day_of_week)}</span>
                    {hour.is_closed ? (
                      <span className="text-zinc-500">Cerrado</span>
                    ) : (
                      <span className="font-medium text-zinc-900">
                        {hour.open_time.slice(0, 5)} – {hour.close_time.slice(0, 5)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Loyalty program */}
          {business.loyalty_enabled && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-zinc-950">
                <Award className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-zinc-900">Programa de puntos</p>
                <p className="mt-0.5 text-sm text-zinc-700">
                  Cada {business.loyalty_visits} visitas: <b>{business.loyalty_reward}</b>. Se cuentan solas al reservar con tu cuenta.
                </p>
              </div>
            </div>
          )}

          {/* CTA sticky */}
          <div className="sticky top-20 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm text-zinc-500">Reserva tu cita online en menos de 60 segundos</p>
            <Link href={`/negocio/${slug}/reservar`}>
              <Button fullWidth size="lg" style={brandStyle}>
                Reservar ahora
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <PoweredByTiqo source="negocio" slug={slug} />
    </div>
  )
}
