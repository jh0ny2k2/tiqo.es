import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MapPin, Star, ChevronRight, Scissors } from 'lucide-react'
import { loadDirectory, loadPlace } from '@/lib/directory'
import { DirectoryShell } from '@/components/directory/directory-shell'

export const revalidate = 3600

const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')

export async function generateStaticParams() {
  return (await loadDirectory()).map((p) => ({ ciudad: p.slug }))
}

export async function generateMetadata({ params }: PageProps<'/barberias/[ciudad]'>): Promise<Metadata> {
  const place = await loadPlace((await params).ciudad)
  if (!place) return { title: 'Barberías', robots: { index: false } }
  const n = place.businesses.length
  return {
    title: `Barberías en ${place.name} con cita online`,
    description: `${n} ${n === 1 ? 'barbería' : 'barberías'} en ${place.name} donde reservar tu cita online las 24 horas: elige profesional, servicio y hora en segundos.`,
    alternates: { canonical: `/barberias/${place.slug}` },
  }
}

export default async function PlacePage({ params }: PageProps<'/barberias/[ciudad]'>) {
  const place = await loadPlace((await params).ciudad)
  if (!place) notFound()

  // Structured data: the list of businesses, so Google understands the page.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Barberías en ${place.name}`,
    itemListElement: place.businesses.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${BASE}/negocio/${b.slug}`,
      name: b.name,
    })),
  }

  return (
    <DirectoryShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav className="mb-4 text-sm text-zinc-500" aria-label="Ruta">
        <Link href="/barberias" className="hover:text-zinc-900">Barberías</Link>
        <span className="mx-1.5">/</span>
        <span className="text-zinc-700">{place.name}</span>
      </nav>

      <h1 className="text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">Barberías en {place.name}</h1>
      <p className="mt-2 max-w-2xl text-zinc-600">
        Reserva tu cita online en {place.businesses.length === 1 ? 'esta barbería' : `estas ${place.businesses.length} barberías`} de {place.name}: eliges profesional, servicio y hora, y te llega la confirmación al momento.
      </p>

      <ul className="mt-8 space-y-3">
        {place.businesses.map((b) => (
          <li key={b.id}>
            <Link
              href={`/negocio/${b.slug}`}
              className="group flex gap-4 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
            >
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-zinc-100">
                {b.logoUrl || b.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={(b.logoUrl ?? b.coverUrl)!} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <Scissors className="h-6 w-6 text-zinc-400" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-lg font-bold text-zinc-900">{b.name}</span>
                  {b.rating !== null && (
                    <span className="inline-flex items-center gap-1 text-sm text-zinc-600">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <b className="text-zinc-900">{b.rating.toFixed(1).replace('.', ',')}</b> ({b.reviews})
                    </span>
                  )}
                </span>
                {(b.address || b.city) && (
                  <span className="mt-0.5 flex items-center gap-1 text-sm text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{[b.address, b.city].filter(Boolean).join(', ')}</span>
                  </span>
                )}
                {b.description && <span className="mt-1.5 line-clamp-2 block text-sm text-zinc-600">{b.description}</span>}
                <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-zinc-900 group-hover:underline">
                  Reservar cita <ChevronRight className="h-4 w-4" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-10 rounded-2xl bg-zinc-900 p-6 text-white">
        <p className="text-lg font-bold">¿Tienes una barbería en {place.name}?</p>
        <p className="mt-1 text-sm text-zinc-400">Aparece aquí y recibe reservas online 24 h. Prueba gratis 30 días, sin tarjeta.</p>
        <Link href="/auth/register" className="mt-4 inline-flex rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-100">
          Crear mi página gratis
        </Link>
      </div>
    </DirectoryShell>
  )
}
