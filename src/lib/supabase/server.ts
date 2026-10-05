import { cache } from 'react'
import { createServerClient } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

/**
 * The signed-in user for rendering pages, verified locally from the JWT
 * (ES256 signing keys) instead of calling the Auth server on every request.
 * Mutations that must see revocations immediately can still use auth.getUser().
 */
export const getSessionUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const c = data?.claims
  if (!c?.sub) return null
  return {
    id: c.sub,
    email: c.email,
    phone: c.phone,
    aud: Array.isArray(c.aud) ? c.aud[0] : c.aud,
    role: c.role,
    app_metadata: c.app_metadata ?? {},
    user_metadata: c.user_metadata ?? {},
    created_at: '',
  } as User
})

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Called from Server Component — cookies set by middleware
          }
        },
      },
    }
  )
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function createAdminClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}
