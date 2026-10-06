import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/dashboard',
    name: 'Tiqo · Tu agenda',
    short_name: 'Tiqo',
    description: 'Tu agenda de citas: reservas online, avisos al momento y tu calendario siempre a mano.',
    lang: 'es-ES',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#fafafa',
    theme_color: '#18181b',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/pwa-icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/maskable-512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Calendario', url: '/dashboard/calendar' },
      { name: 'Citas', url: '/dashboard/appointments' },
    ],
  }
}
