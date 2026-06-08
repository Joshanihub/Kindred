import { getAdminClient } from '@/lib/supabase'
import crypto from 'crypto'

interface IdempotencyRecord {
  key: string
  user_id: string
  endpoint: string
  response_status: number
  response_body: string
  created_at: string
}

/**
 * Idempotency key middleware.
 * Accepts an `Idempotency-Key` header.
 * If a previous request with the same key+endpoint+user exists, return cached response.
 * Otherwise, invoke the handler and cache the result.
 *
 * Usage:
 *   const idempotency = await checkIdempotency(request, userId, '/api/donations')
 *   if (idempotency.cached) return idempotency.response
 *   ... do work ...
 *   await saveIdempotencyResult(idempotency.key!, userId, '/api/donations', response)
 */
export async function checkIdempotency(
  headers: Headers,
  userId: string,
  endpoint: string
): Promise<{ cached: false; key: string | null } | { cached: true; response: Response }> {
  const key = headers.get('idempotency-key')
  if (!key) return { cached: false, key: null }

  const supabase = getAdminClient()
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${userId}:${endpoint}:${key}`)
    .digest('hex')

  const { data, error } = await supabase
    .from('idempotency_keys')
    .select('*')
    .eq('fingerprint', fingerprint)
    .maybeSingle()

  if (error) {
    console.warn('[Idempotency] DB lookup failed, proceeding without cache:', error.message)
    return { cached: false, key }
  }

  if (data) {
    // Return cached response
    const cachedBody = JSON.parse(data.response_body)
    return {
      cached: true,
      response: new Response(data.response_body, {
        status: data.response_status,
        headers: {
          'Content-Type': 'application/json',
          'X-Idempotency-Replayed': 'true',
        },
      }),
    }
  }

  return { cached: false, key }
}

export async function saveIdempotencyResult(
  key: string,
  userId: string,
  endpoint: string,
  status: number,
  body: string
): Promise<void> {
  const supabase = getAdminClient()
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${userId}:${endpoint}:${key}`)
    .digest('hex')

  const { error } = await supabase.from('idempotency_keys').insert({
    fingerprint,
    idempotency_key: key,
    user_id: userId,
    endpoint,
    response_status: status,
    response_body: body,
  })

  if (error && error.code !== '23505') {
    // Ignore unique violation (race condition), log everything else
    console.error('[Idempotency] Failed to save result:', error.message)
  }
}
