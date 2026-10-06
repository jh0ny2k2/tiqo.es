import type { Metadata, Viewport } from 'next'
import QRCode from 'qrcode'
import { loadScreenData } from '@/lib/screen'
import { FrontDeskScreen } from '@/components/screen/front-desk-screen'

export const metadata: Metadata = {
  title: 'Pantalla del local',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#09090b',
}

export default async function ScreenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const data = await loadScreenData(token)

  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zinc-950 px-6 text-center text-white">
        <div>
          <p className="text-2xl font-bold">Este enlace no funciona</p>
          <p className="mt-2 text-zinc-400">Puede que se haya desactivado. Copia el nuevo desde tu panel: Pantalla del local.</p>
        </div>
      </div>
    )
  }

  const qrDataUrl = await QRCode.toDataURL(data.bookingUrl, { width: 320, margin: 1, color: { dark: '#09090b', light: '#ffffff' } })
  return <FrontDeskScreen data={data} qrDataUrl={qrDataUrl} />
}
