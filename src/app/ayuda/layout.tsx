import Link from 'next/link'
import type { Metadata } from 'next'
import { Scissors, LifeBuoy } from 'lucide-react'
import { LEGAL, LEGAL_LINKS } from '@/lib/legal'

export const metadata: Metadata = {
  title: { default: 'Centro de ayuda', template: '%s · Ayuda | Tiqo' },
  description: 'Tutoriales paso a paso para sacar partido a Tiqo: servicios, empleados, agenda, pagos y más.',
}

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-30 border-b border-zinc-100 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900">
                <Scissors className="h-3.5 w-3.5 text-white" />
              </span>
              <span className="font-bold text-zinc-900">{LEGAL.brand}</span>
            </Link>
            <span className="text-zinc-200">/</span>
            <Link href="/ayuda" className="flex items-center gap-1.5 text-sm font-semibold text-zinc-700 hover:text-zinc-900">
              <LifeBuoy className="h-4 w-4 text-amber-500" />
              Ayuda
            </Link>
          </div>
          <Link
            href="/dashboard"
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
          >
            Ir a mi panel
          </Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-zinc-100">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-zinc-500 sm:flex-row">
          <p>
            ¿No encuentras lo que buscas?{' '}
            <Link href="/contacto" className="font-medium text-zinc-900 underline">Contáctanos</Link>
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-zinc-900">{l.label}</Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
