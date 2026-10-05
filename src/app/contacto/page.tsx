import Link from 'next/link'
import type { Metadata } from 'next'
import { Scissors, Mail, LifeBuoy, Clock } from 'lucide-react'
import { LEGAL, LEGAL_LINKS } from '@/lib/legal'
import { ContactForm } from './contact-form'

export const metadata: Metadata = {
  title: 'Contacto',
  description: '¿Tienes dudas sobre Tiqo? Escríbenos y te ayudamos a poner en marcha las reservas online de tu negocio.',
  alternates: { canonical: '/contacto' },
}

export default function ContactPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="border-b border-zinc-100">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900">
              <Scissors className="h-3.5 w-3.5 text-white" />
            </span>
            <span className="font-bold text-zinc-900">{LEGAL.brand}</span>
          </Link>
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">Volver al inicio</Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-10 px-4 py-14 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <p className="text-sm font-semibold text-amber-700">Contacto</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-900 sm:text-4xl">Hablemos</h1>
          <p className="mt-3 text-zinc-500">
            ¿Quieres saber si Tiqo encaja con tu negocio o necesitas ayuda con tu cuenta? Escríbenos y te contestamos personalmente.
          </p>

          <div className="mt-8 space-y-3">
            <a href={`mailto:${LEGAL.email}`} className="flex items-center gap-3 rounded-2xl border border-zinc-100 p-4 hover:border-zinc-200 hover:bg-zinc-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white"><Mail className="h-4 w-4" /></span>
              <span>
                <span className="block text-xs text-zinc-500">Email</span>
                <span className="text-sm font-semibold text-zinc-900">{LEGAL.email}</span>
              </span>
            </a>
            <Link href="/ayuda" className="flex items-center gap-3 rounded-2xl border border-zinc-100 p-4 hover:border-zinc-200 hover:bg-zinc-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><LifeBuoy className="h-4 w-4" /></span>
              <span>
                <span className="block text-xs text-zinc-500">¿Prefieres resolverlo tú?</span>
                <span className="text-sm font-semibold text-zinc-900">Centro de ayuda con tutoriales</span>
              </span>
            </Link>
            <div className="flex items-center gap-3 rounded-2xl p-4 text-sm text-zinc-500">
              <Clock className="h-4 w-4 shrink-0" />
              Te respondemos por email lo antes posible.
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm sm:p-8">
          <ContactForm />
        </div>
      </main>

      <footer className="border-t border-zinc-100">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 py-8 text-sm text-zinc-500">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-zinc-900">{l.label}</Link>
          ))}
        </div>
      </footer>
    </div>
  )
}
