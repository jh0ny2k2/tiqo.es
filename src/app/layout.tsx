import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'

const geist = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: {
    default: 'Tiqo — Gestión de citas para barberías',
    template: '%s | Tiqo',
  },
  description: 'La plataforma más sencilla para gestionar reservas en tu barbería. Sin complicaciones, más clientes.',
  keywords: ['barbería', 'reservas online', 'citas barbería', 'gestión barbería'],
  openGraph: {
    title: 'Tiqo — Gestión de citas para barberías',
    description: 'La plataforma más sencilla para gestionar reservas en tu barbería.',
    type: 'website',
    locale: 'es_ES',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} h-full`}>
      <body className="min-h-full bg-white text-zinc-900 antialiased">
        {children}
      </body>
    </html>
  )
}
