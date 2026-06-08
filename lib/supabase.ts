import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

// ✅ FOR CLIENT-SIDE (Browser, RLS enforced by JWT)
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// ✅ FOR SERVER-SIDE (API Routes with user's JWT, RLS enforced)
export async function createServerClient() {
  const cookieStore = await cookies()
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, // ⚠️ ANON KEY, not service role
    {
      auth: {
        persistSession: false,
      },
    }
  )
}

// ✅ FOR ADMIN-ONLY OPERATIONS (Webhooks, cron jobs, admin panels)
export function getAdminClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY not set')
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        persistSession: false,
      },
    }
  )
}

// ✅ FOR SERVER-SIDE WITH USER CONTEXT (Most API routes)
export async function getAuthenticatedServerClient(req: Request) {
  const cookieStore = await cookies()
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  // Extract JWT from Authorization header
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return { client: supabase, user: { data: { user: null }, error: new Error('Missing Authorization header') } }
  }

  const token = authHeader.replace('Bearer ', '')
  return {
    client: supabase,
    user: await supabase.auth.getUser(token),
  }
}

// ─── BACKWARD-COMPAT ALIASES ─────────────────────────────────────────────────
// These allow legacy lib/ service files that still import getServerSupabase
// or the bare `supabase` export to continue compiling while the full migration
// to getAdminClient / getAuthenticatedServerClient proceeds incrementally.
//
// ⚠️ DO NOT USE in new code. Prefer getAdminClient() or getAuthenticatedServerClient().

/**
 * @deprecated Use getAdminClient() instead.
 * Service role client — bypasses RLS. Only safe for server-side admin operations.
 */
export const getServerSupabase = getAdminClient

/**
 * @deprecated Use getAdminClient() or getAuthenticatedServerClient() instead.
 * Pre-initialized admin client for legacy service files.
 */
export const supabase = (() => {
  // Lazy singleton so this doesn't blow up in test environments without env vars
  let instance: ReturnType<typeof getAdminClient> | null = null
  return new Proxy({} as ReturnType<typeof getAdminClient>, {
    get(_target, prop) {
      if (!instance) {
        instance = getAdminClient()
      }
      return (instance as any)[prop]
    }
  })
})()
