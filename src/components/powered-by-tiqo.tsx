import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { LogoMark, Wordmark } from '@/components/brand/logo'

/**
 * Footer on customer-facing pages. Every business page is a small ad for
 * Tiqo: UTM tags let Analytics show which business brought each sign-up.
 */
export function PoweredByTiqo({ source, slug }: { source: 'negocio' | 'reserva' | 'resena'; slug?: string }) {
  const params = new URLSearchParams({
    utm_source: 'tiqo',
    utm_medium: source,
    utm_campaign: 'crea_tu_pagina',
    ...(slug ? { utm_content: slug } : {}),
  })

  return (
    <footer className="mx-auto max-w-5xl px-4 pb-10 pt-4">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-100 bg-white px-5 py-4 text-center shadow-sm sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-2.5">
          <LogoMark size="md" />
          <p className="text-sm text-zinc-600">
            Reservas online con <Wordmark size="xs" className="align-baseline" />
            <span className="hidden sm:inline"> · ¿Tienes una barbería o un salón?</span>
          </p>
        </div>
        <Link
          href={`/?${params}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
        >
          Crea tu página gratis <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </footer>
  )
}
