import { cookies } from 'next/headers'
import { REFERRAL_COOKIE, isReferralCode } from '@/lib/referral-code'

// tiqo.es/r/<code>: remember who invited (30 days) and go to sign-up.
export async function GET(request: Request, { params }: RouteContext<'/r/[code]'>) {
  const code = (await params).code.toLowerCase()
  const url = new URL('/auth/register', request.url)
  if (isReferralCode(code)) {
    ;(await cookies()).set(REFERRAL_COOKIE, code, {
      maxAge: 60 * 60 * 24 * 30,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    })
    url.searchParams.set('ref', code)
  }
  return Response.redirect(url, 307)
}
