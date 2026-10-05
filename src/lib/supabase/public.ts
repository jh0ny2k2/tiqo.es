import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Cookie-less anon client for public pages. Reading no cookies lets Next.js
// cache those pages (ISR); RLS still limits it to publicly readable rows.
export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
