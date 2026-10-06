import Link from 'next/link'
import type { Metadata } from 'next'
import { MapPin, ChevronRight } from 'lucide-react'
import { loadDirectory } from '@/lib/directory'
import { DirectoryShell } from '@/components/directory/directory-shell'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Barberías con cita online por ciudad',
  description: 'Encuentra barberías y peluquerías cerca de ti y reserva tu cita online en segundos, las 24 horas. Elige ciudad, profesional y hora.',
  alternates: { canonical: '/barberias' },
}

export default async function DirectoryPage() {
  const places = await loadDirectory()
  const total = new Set(places.flatMap((p) => p.businesses.map((b) => b.id))).size

  return (
    <DirectoryShell>
      <h1 className="text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">Barberías con cita online</h1>
      <p className="mt-2 max-w-2xl text-zinc-600">
        Elige tu ciudad y reserva en segundos, a cualquier hora, sin llamar.
        {total > 0 && ` ${total} ${total === 1 ? 'negocio ya acepta' : 'negocios ya aceptan'} reservas con Tiqo.`}
      </p>

      {places.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-zinc-200 bg-white p-10 text-center text-zinc-500">
          Muy pronto verás aquí las barberías de tu ciudad.
        </p>
      ) : (
        <ul className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/barberias/${p.slug}`}
                className="flex items-center gap-3 rounded-2xl border border-zinc-100 bg-white px-4 py-3.5 shadow-sm transition-shadow hover:shadow-md"
              >
                <MapPin className="h-4 w-4 shrink-0 text-amber-600" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-zinc-900">Barberías en {p.name}</span>
                  <span className="text-xs text-zinc-500">{p.businesses.length} {p.businesses.length === 1 ? 'negocio' : 'negocios'}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DirectoryShell>
  )
}
