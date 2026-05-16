import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient as createBrowserSupabaseClient } from './supabase/client'

const fallbackSupabaseUrl = 'http://127.0.0.1:54321'
const fallbackSupabaseKey = 'local-build-placeholder'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || fallbackSupabaseUrl
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  fallbackSupabaseKey

export const createClient = createBrowserSupabaseClient

export const supabase = typeof window === 'undefined'
  ? createSupabaseClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : createBrowserSupabaseClient()

// Server-side service-role client. Only import this in route handlers or server-only modules.
export const getServerSupabase = () => {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || fallbackSupabaseKey
  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
    },
  })
}
