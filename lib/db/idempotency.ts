import { withUserContext } from '@/lib/neon'

export type IdempotencyReservation =
  | { kind: 'new' }
  | { kind: 'pending' }
  | { kind: 'replay'; status: number; body: Record<string, unknown> }
  | { kind: 'mismatch' }

export async function reserveIdempotency(
  userId: string,
  endpoint: string,
  key: string,
  requestHash: string,
): Promise<IdempotencyReservation> {
  return withUserContext(userId, async (client) => {
    const inserted = await client.query<{ user_id: string }>(
      `INSERT INTO public.idempotency_keys (user_id, endpoint, idempotency_key, request_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, endpoint, idempotency_key) DO NOTHING
       RETURNING user_id`,
      [userId, endpoint, key, requestHash],
    )

    if (inserted.rowCount === 1) return { kind: 'new' }

    const existing = await client.query<{
      request_hash: string
      response_status: number | null
      response_body: Record<string, unknown> | null
    }>(
      `SELECT request_hash, response_status, response_body
       FROM public.idempotency_keys
       WHERE user_id = $1 AND endpoint = $2 AND idempotency_key = $3
       FOR UPDATE`,
      [userId, endpoint, key],
    )
    const record = existing.rows[0]
    if (!record) throw new Error('Unable to retrieve the idempotency record.')
    if (record.request_hash !== requestHash) return { kind: 'mismatch' }
    if (record.response_status !== null && record.response_body !== null) {
      return {
        kind: 'replay',
        status: record.response_status,
        body: record.response_body,
      }
    }

    return { kind: 'pending' }
  })
}

export async function completeIdempotency(
  userId: string,
  endpoint: string,
  key: string,
  status: number,
  body: Record<string, unknown>,
): Promise<void> {
  await withUserContext(userId, async (client) => {
    const result = await client.query(
      `UPDATE public.idempotency_keys
       SET response_status = $4, response_body = $5::jsonb
       WHERE user_id = $1 AND endpoint = $2 AND idempotency_key = $3`,
      [userId, endpoint, key, status, JSON.stringify(body)],
    )
    if (result.rowCount !== 1) throw new Error('Unable to persist the idempotent response.')
  })
}

export async function releaseIdempotency(
  userId: string,
  endpoint: string,
  key: string,
): Promise<void> {
  await withUserContext(userId, async (client) => {
    await client.query(
      `DELETE FROM public.idempotency_keys
       WHERE user_id = $1 AND endpoint = $2 AND idempotency_key = $3
         AND response_status IS NULL`,
      [userId, endpoint, key],
    )
  })
}
