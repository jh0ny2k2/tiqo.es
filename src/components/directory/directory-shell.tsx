import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

/** Header + footer for the public directory pages (/barberias…). */
export function DirectoryShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-50">
      <header className="border-b border-zinc-100 bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" aria-label="Tiqo, inicio"><Logo size="sm" /></Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/barberias" className="text-zinc-600 hover:text-zinc-900">Barberías</Link>
            <Link href="/auth/register" className="rounded-xl bg-zinc-900 px-3.5 py-2 font-semibold text-white hover:bg-zinc-700">
              ¿Tienes un negocio?
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
      <footer className="border-t border-zinc-100 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-zinc-500 sm:flex-row">
          <p>Reservas online para barberías y peluquerías.</p>
          <Link href="/" className="font-medium text-zinc-700 hover:text-zinc-900">Crea la página de tu negocio gratis →</Link>
        </div>
      </footer>
    </div>
  )
}
