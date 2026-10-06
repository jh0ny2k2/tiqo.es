import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

// Only routes that read the logged-in user need the session refreshed.
// Public pages (landing, legal, business profile) and API routes skip it.
export const config = {
  matcher: [
    '/dashboard/:path*',
    '/mi-cuenta/:path*',
    '/explorar/:path*',
    '/auth/:path*',
    '/invitacion/:path*',
    '/negocio/:slug/reservar/:path*',
    '/admin/:path*',
  ],
}
