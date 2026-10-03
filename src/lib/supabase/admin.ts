import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Service-role client WITHOUT user cookies. Using the SSR client with the
// service key would forward the user's JWT and silently apply RLS.
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY no está configurada')
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
