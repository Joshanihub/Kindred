import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient as createBrowserSupabaseClient } from './supabase/client'
import { getEnv, assertServerEnv } from './env'

export const createClient = createBrowserSupabaseClient

// Client-side Supabase instance
export const supabase = typeof window === 'undefined'
  ? (() => {
      // Server-side: use anon key
      const env = getEnv()
      return createSupabaseClient(env.supabaseUrl, env.supabasePublishableKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      })
    })()
  : createBrowserSupabaseClient()

// Server-side service-role client. Only import this in route handlers or server-only modules.
export const getServerSupabase = () => {
  const env = assertServerEnv()
  return createSupabaseClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
    },
  })
}
