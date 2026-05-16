import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient as createBrowserSupabaseClient } from '@/utils/supabase/client'

// Supabase credentials - must be set in environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set.')
}

export const createClient = createBrowserSupabaseClient

// Browser-side client - uses the browser client helper
export const supabase = typeof window === 'undefined'
  ? createSupabaseClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : createBrowserSupabaseClient()

// Server-side service-role client. Only import this in route handlers or server-only modules.
// Use with caution - this bypasses Row Level Security
export const getServerSupabase = () => {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) {
    console.warn('SUPABASE_SERVICE_ROLE_KEY not set - using publishable key. This is not secure for admin operations.')
    return createSupabaseClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
      },
    })
  }
  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
    },
  })
}
