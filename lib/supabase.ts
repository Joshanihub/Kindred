import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// ✅ FOR CLIENT-SIDE (Browser, RLS enforced by JWT)
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// ✅ FOR SERVER-SIDE (API Routes with user's JWT, RLS enforced)
export async function createServerClient() {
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
  type AdminClient = SupabaseClient
  let instance: AdminClient | null = null

  const getInstance = (): AdminClient => {
    if (instance) return instance

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceRoleKey) {
      throw new Error('Supabase admin credentials are not configured.')
    }

    instance = createClient(url, serviceRoleKey, {
      auth: { persistSession: false },
    })
    return instance
  }

  return new Proxy({} as AdminClient, {
    get(_target, property) {
      const client = getInstance()
      const value = Reflect.get(client, property, client)
      return typeof value === 'function' ? value.bind(client) : value
    },
  })
}

// ✅ FOR SERVER-SIDE WITH USER CONTEXT (Most API routes)
// Passes the user's JWT via global headers so auth.uid() resolves correctly in
// every RLS policy — without this, all server-side queries run as anon and
// auth.uid() returns null, causing "violates row-level security policy" errors.
export async function getAuthenticatedServerClient(req: Request) {
  const authHeader = req.headers.get('Authorization')
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null

  if (!token) {
    // Return anon client — RLS will correctly block any user-specific operations
    const anonClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    )
    return {
      client: anonClient,
      user: { data: { user: null }, error: new Error('Missing Authorization header') },
    }
  }

  // Forward the JWT in the Authorization header so PostgREST sets auth.uid()
  // for every query made with this client, enabling RLS to evaluate correctly.
  const authedClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false },
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    }
  )

  return {
    client: authedClient,
    user: await authedClient.auth.getUser(token),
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
      return Reflect.get(instance, prop)
    }
  })
})()
