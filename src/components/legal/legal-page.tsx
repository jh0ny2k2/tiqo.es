import Link from 'next/link'
import { Scissors } from 'lucide-react'
import { LEGAL, LEGAL_LINKS } from '@/lib/legal'

interface Props {
  title: string
  intro?: string
  children: React.ReactNode
}

export function LegalPage({ title, intro, children }: Props) {
  return (
    <div className="min-h-dvh bg-white">
      <nav className="border-b border-zinc-100">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900">
              <Scissors className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-bold text-zinc-900">{LEGAL.brand}</span>
          </Link>
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">Volver al inicio</Link>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Información legal</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-900">{title}</h1>
        <p className="mt-2 text-sm text-zinc-400">Última actualización: {LEGAL.lastUpdated}</p>
        {intro && <p className="mt-6 text-zinc-600 leading-relaxed">{intro}</p>}

        <div className="legal-content mt-8 space-y-8 text-[15px] leading-relaxed text-zinc-600">
          {children}
        </div>
      </main>

      <footer className="border-t border-zinc-100">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-5 gap-y-2 px-4 py-8 text-sm text-zinc-500">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-zinc-900">{l.label}</Link>
          ))}
        </div>
      </footer>
    </div>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold text-zinc-900">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

export function List({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}
