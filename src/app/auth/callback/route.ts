import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeRedirectPath } from '@/lib/utils'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = safeRedirectPath(requestUrl.searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { data } = await supabase.auth.exchangeCodeForSession(code)

    if (next) {
      return NextResponse.redirect(new URL(next, requestUrl.origin))
    }

    const accountType = data.user?.user_metadata?.account_type ?? 'business'
    const destination = accountType === 'customer' ? '/explorar' : '/auth/onboarding'
    return NextResponse.redirect(new URL(destination, requestUrl.origin))
  }

  return NextResponse.redirect(new URL('/auth/login', requestUrl.origin))
}
