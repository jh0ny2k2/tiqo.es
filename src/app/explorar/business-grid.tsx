'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { MapPin, Star, Search, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Business {
  id: string; name: string; slug: string
  city: string | null; address: string | null; description: string | null
  category: string; logo_url: string | null; cover_url: string | null
  avg_rating: number | null; review_count: number; service_count: number
}

const CATEGORIES: { key: string; label: string }[] = [
  { key: '',           label: 'Todos'       },
  { key: 'barbershop', label: 'Barberías'   },
  { key: 'hair_salon', label: 'Peluquerías' },
  { key: 'nail_salon', label: 'Uñas'        },
  { key: 'spa',        label: 'Spa'         },
  { key: 'beauty',     label: 'Belleza'     },
]

const CATEGORY_LABELS: Record<string, string> = {
  barbershop: 'Barbería', hair_salon: 'Peluquería',
  nail_salon: 'Uñas',     spa: 'Spa',   beauty: 'Belleza',
}

const COVER_GRADIENTS: Record<string, string> = {
  barbershop: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
  hair_salon:  'linear-gradient(135deg, #9d174d 0%, #db2777 100%)',
  nail_salon:  'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
  spa:         'linear-gradient(135deg, #064e3b 0%, #059669 100%)',
  beauty:      'linear-gradient(135deg, #78350f 0%, #d97706 100%)',
}

function coverGradient(cat: string): string {
  return COVER_GRADIENTS[cat] ?? 'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)'
}

export function BusinessGrid({ businesses }: { businesses: Business[] }) {
  const [query,    setQuery]    = useState('')
  const [category, setCategory] = useState('')

  const filtered = useMemo(() => {
    const q = query.toLowerCase()
    return businesses.filter((b) => {
      const matchQ = !q || b.name.toLowerCase().includes(q) || b.city?.toLowerCase().includes(q)
      const matchC = !category || b.category === category
      return matchQ && matchC
    })
  }, [businesses, query, category])

  return (
    <div className="space-y-5">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre o ciudad…"
          className="w-full rounded-2xl border border-zinc-200 bg-white py-3.5 pl-11 pr-4 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none transition-shadow"
        />
      </div>

      {/* Category pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {CATEGORIES.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setCategory(key)}
            className={cn(
              'shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-all',
              category === key
                ? 'bg-zinc-900 text-white shadow-sm'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:border-zinc-300'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Count */}
      <p className="text-xs text-zinc-500">
        {filtered.length} negocio{filtered.length !== 1 ? 's' : ''}
      </p>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-200 bg-white py-20 text-center">
          <Search className="h-8 w-8 text-zinc-300" />
          <p className="font-medium text-zinc-500">Sin resultados</p>
          <button
            onClick={() => { setQuery(''); setCategory('') }}
            className="text-sm text-zinc-900 underline"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((biz) => <BusinessCard key={biz.id} biz={biz} />)}
        </div>
      )}
    </div>
  )
}

function BusinessCard({ biz }: { biz: Business }) {
  const initial = biz.name.trim()[0]?.toUpperCase() ?? 'B'
  const gradient = coverGradient(biz.category)

  return (
    <Link
      href={`/negocio/${biz.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm border border-zinc-100/80 transition-all duration-200 hover:shadow-xl hover:-translate-y-1"
    >
      {/* Cover */}
      <div className="relative h-36" style={{ background: gradient }}>
        {biz.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={biz.cover_url}
            alt={biz.name}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <>
            {/* Watermark initial */}
            <span className="absolute inset-0 flex items-center justify-center select-none text-[120px] font-black text-white/10 leading-none">
              {initial}
            </span>
            {/* Subtle dot pattern */}
            <svg className="absolute inset-0 h-full w-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id={`dots-${biz.id}`} x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
                  <circle cx="1.5" cy="1.5" r="1.5" fill="white" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#dots-${biz.id})`} />
            </svg>
          </>
        )}

        {/* Dark overlay when there's a photo */}
        {biz.cover_url && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />
        )}

        {/* Category pill */}
        <div className="absolute left-3 top-3">
          <span className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {CATEGORY_LABELS[biz.category] ?? biz.category}
          </span>
        </div>

        {/* Rating */}
        {biz.avg_rating && (
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 shadow-sm">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span className="text-xs font-bold text-zinc-900">{biz.avg_rating.toFixed(1)}</span>
            {biz.review_count > 0 && (
              <span className="text-[10px] text-zinc-500">({biz.review_count})</span>
            )}
          </div>
        )}

        {/* Floating logo */}
        <div className="absolute bottom-0 left-4 translate-y-1/2 z-10">
          {biz.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={biz.logo_url}
              alt={biz.name}
              loading="lazy"
              decoding="async"
              className="h-14 w-14 rounded-2xl border-[3px] border-white shadow-md object-cover"
            />
          ) : (
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-white shadow-md text-xl font-black text-white"
              style={{ background: gradient }}
            >
              {initial}
            </div>
          )}
        </div>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-10">
        <div>
          <h3 className="font-bold text-zinc-900 text-[15px] leading-tight">{biz.name}</h3>
          {biz.city && (
            <div className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
              <MapPin className="h-3 w-3 shrink-0" />
              {biz.city}
            </div>
          )}
        </div>

        {biz.description && (
          <p className="mt-2.5 text-sm text-zinc-500 line-clamp-2 leading-snug flex-1">
            {biz.description}
          </p>
        )}

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between gap-2">
          {biz.service_count > 0 ? (
            <span className="text-xs text-zinc-500">
              {biz.service_count} servicio{biz.service_count !== 1 ? 's' : ''}
            </span>
          ) : (
            <span />
          )}
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white group-hover:bg-zinc-700 transition-colors">
            Reservar
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  )
}
