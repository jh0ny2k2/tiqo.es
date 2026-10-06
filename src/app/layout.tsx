import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { AnalyticsConsent } from '@/components/analytics-consent'

const geist = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es').replace(/\/$/, '')
const DESCRIPTION =
  'Reservas online y agenda para barberías y peluquerías. Tus clientes reservan 24 h, tú recibes confirmaciones y recordatorios automáticos. 30 días gratis, sin tarjeta.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Tiqo — Reservas online y agenda para barberías',
    template: '%s | Tiqo',
  },
  description: DESCRIPTION,
  applicationName: 'Tiqo',
  keywords: ['reservas online barbería', 'agenda barbería', 'citas peluquería', 'software barbería', 'programa de citas', 'reservar cita barbero'],
  openGraph: {
    title: 'Tiqo — Reservas online y agenda para barberías',
    description: DESCRIPTION,
    siteName: 'Tiqo',
    type: 'website',
    locale: 'es_ES',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tiqo — Reservas online y agenda para barberías',
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
  // Installed on the home screen (iOS reads these instead of the manifest).
  appleWebApp: { capable: true, title: 'Tiqo', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  themeColor: '#18181b',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} h-full`}>
      <body className="min-h-full bg-white text-zinc-900 antialiased">
        {children}
        <AnalyticsConsent />
      </body>
    </html>
  )
}
