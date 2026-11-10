import { NextRequest, NextResponse } from 'next/server'
import { z, ZodSchema } from 'zod'
import { errorLogger } from './error-logger'

type SupabaseClientLike = {
  auth: {
    getUser: (token: string) => Promise<{ data: { user: { id: string; email?: string | null } | null }; error: unknown }>
  }
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        single: () => PromiseLike<{
          data: unknown
          error?: unknown
        }>
      }
    }
  }
}

function isSupabaseClientLike(value: unknown): value is SupabaseClientLike {
  if (typeof value !== 'object' || value === null) return false

  const auth = Reflect.get(value, 'auth')
  return (
    typeof auth === 'object' &&
    auth !== null &&
    typeof Reflect.get(auth, 'getUser') === 'function' &&
    typeof Reflect.get(value, 'from') === 'function'
  )
}

type RateLimitEntry = {
  count: number
  resetAt: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export type AuthenticatedUser = {
  id: string
  email?: string | null
  role: 'user' | 'moderator' | 'admin'
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for')
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
}

async function upstashRateLimit(storeKey: string, limit: number, windowMs: number) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) return null

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000))
  const response = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', storeKey],
      ['EXPIRE', storeKey, windowSeconds, 'NX'],
      ['TTL', storeKey],
    ]),
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`Upstash rate limit failed: ${response.status}`)
  }

  const results = await response.json() as Array<{ result: number }>
  const count = Number(results[0]?.result || 0)
  const ttl = Number(results[2]?.result || windowSeconds)

  return {
    limited: count > limit,
    remaining: Math.max(0, limit - count),
    resetSeconds: Math.max(1, ttl),
  }
}

function devRateLimit(storeKey: string, limit: number, windowMs: number) {
  const now = Date.now()
  const entry = rateLimitStore.get(storeKey)

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(storeKey, { count: 1, resetAt: now + windowMs })
    return false
  }

  if (entry.count >= limit) {
    return true
  }

  entry.count += 1
  return false
}

export async function rateLimit(request: NextRequest, key: string, limit = 60, windowMs = 60_000) {
  const storeKey = `${key}:${getClientIp(request)}`

  try {
    const durableResult = await upstashRateLimit(storeKey, limit, windowMs)

    if (durableResult) {
      if (durableResult.limited) {
        return NextResponse.json(
          { error: 'Too many requests' },
          {
            status: 429,
            headers: {
              'Retry-After': String(durableResult.resetSeconds),
              'X-RateLimit-Remaining': String(durableResult.remaining),
            },
          }
        )
      }

      return null
    }

    if (process.env.NODE_ENV === 'production') {
      return jsonError('Rate limiter is not configured', 503)
    }

    return devRateLimit(storeKey, limit, windowMs) ? jsonError('Too many requests', 429) : null
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: key, context: 'rate-limit' })
    return jsonError('Rate limiter unavailable', 503)
  }
}

function hasSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some((cookie) => (
    cookie.name.startsWith('sb-') ||
    cookie.name.startsWith('neon_auth') ||
    cookie.name.startsWith('__Secure-neon_auth') ||
    cookie.name === 'better-auth.session_token' ||
    cookie.name === '__Secure-better-auth.session_token' ||
    cookie.name === 'session' ||
    cookie.name === 'access_token'
  ))
}

export function verifyCsrf(request: NextRequest) {
  if (!MUTATING_METHODS.has(request.method)) return null
  if (request.headers.get('authorization')?.startsWith('Bearer ')) return null
  if (!hasSessionCookie(request)) return null

  const origin = request.headers.get('origin')
  if (origin) {
    try {
      if (new URL(origin).origin === new URL(request.url).origin) return null
    } catch {
      return jsonError('Invalid request origin', 403)
    }
  }

  const headerToken = request.headers.get('x-csrf-token')
  const cookieToken = request.cookies.get('csrf-token')?.value

  if (!headerToken || !cookieToken || headerToken !== cookieToken) {
    return jsonError('Invalid CSRF token', 403)
  }

  return null
}

export async function parseJson<T>(request: NextRequest, schema: ZodSchema<T>) {
  const csrfError = verifyCsrf(request)
  if (csrfError) {
    return { data: null, error: csrfError }
  }

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)

    if (!parsed.success) {
      return {
        error: jsonError(parsed.error.issues[0]?.message || 'Invalid request body', 400),
        data: null,
      }
    }

    return { data: parsed.data, error: null }
  } catch {
    return { data: null, error: jsonError('Invalid JSON body', 400) }
  }
}

export async function requireUser(request: NextRequest, supabase: unknown) {
  if (!isSupabaseClientLike(supabase)) {
    return { user: null, error: jsonError('Authentication service unavailable', 503) }
  }

  const authHeader = request.headers.get('authorization')
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice('Bearer '.length) : null

  if (!token) {
    return { user: null, error: jsonError('Unauthorized', 401) }
  }

  const { data, error } = await supabase.auth.getUser(token)

  if (error || !data.user) {
    return { user: null, error: jsonError('Unauthorized', 401) }
  }

  const { data: profile } = await supabase
    .from('users')
    .select('role')
    .eq('id', data.user.id)
    .single()
  const profileRole =
    typeof profile === 'object' && profile !== null && 'role' in profile
      ? profile.role
      : null
  const role =
    profileRole === 'admin' || profileRole === 'moderator' || profileRole === 'user'
      ? profileRole
      : 'user'

  return {
    user: {
      id: data.user.id,
      email: data.user.email,
      role,
    } satisfies AuthenticatedUser,
    error: null,
  }
}

export async function requireRole(
  request: NextRequest,
  supabase: unknown,
  allowedRoles: Array<AuthenticatedUser['role']>
) {
  const auth = await requireUser(request, supabase)

  if (auth.error || !auth.user) {
    return auth
  }

  if (!allowedRoles.includes(auth.user.role)) {
    return { user: null, error: jsonError('Insufficient permissions', 403) }
  }

  return auth
}

export const uuidSchema = z.string().uuid()
