import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { withUserContext } from '@/lib/neon'
import { parseJson, rateLimit } from '@/lib/api-security'

const donationQuerySchema = z.object({
  donation_id: z.string().uuid(),
})
const idempotencyKeySchema = z.string().trim().min(1).max(255)

const supplyChainSchema = z.object({
  donation_id: z.string().uuid().optional().nullable(),
  from_entity: z.string().trim().min(2).max(160),
  from_user_id: z.string().uuid().optional().nullable(),
  to_entity: z.string().trim().min(2).max(160),
  to_user_id: z.string().uuid().optional().nullable(),
  to_location: z.string().trim().max(180).optional().nullable(),
  supply_type: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().finite().positive(),
  verification_photo_url: z.string().url().optional().nullable(),
})

type SupplyChainTransaction = {
  id: string
  donation_id: string | null
  from_entity: string
  from_user_id: string | null
  to_entity: string
  to_user_id: string | null
  to_location: string | null
  supply_type: string
  quantity: number
  timestamp: string
  verification_photo_url: string | null
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

function forbidden() {
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-chain:get', 60)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    const parsedQuery = donationQuerySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    )
    if (!parsedQuery.success) {
      return NextResponse.json({ error: 'A valid donation_id is required' }, { status: 400 })
    }

    const transactions = await withUserContext(user.id, async (client) => {
      const result = await client.query<SupplyChainTransaction>(
        `SELECT id, donation_id, from_entity, from_user_id, to_entity, to_user_id,
                to_location, supply_type, quantity::float8 AS quantity,
                timestamp::text AS timestamp, verification_photo_url
         FROM public.supply_chain_transactions
         WHERE donation_id = $1
           AND ($2::boolean OR from_user_id = $3 OR to_user_id = $3)
         ORDER BY timestamp DESC`,
        [parsedQuery.data.donation_id, user.role === 'admin' || user.role === 'moderator', user.id],
      )
      return result.rows
    })

    return NextResponse.json({ transactions })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-chain', context: 'Error fetching supply chain:' })
    return NextResponse.json({ error: 'Failed to fetch supply chain' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-chain:post', 30)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()
    if (user.role !== 'admin' && user.role !== 'moderator') return forbidden()

    const parsed = await parseJson(request, supplyChainSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const parsedKey = idempotencyKeySchema.safeParse(request.headers.get('idempotency-key'))
    if (!parsedKey.success) {
      return NextResponse.json({ error: 'A valid Idempotency-Key header is required' }, { status: 400 })
    }

    const input = parsed.data
    const idempotencyKey = parsedKey.data
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
    const result = await withUserContext(user.id, async (client) => {
      const reservation = await client.query<{ user_id: string }>(
        `INSERT INTO public.idempotency_keys (user_id, endpoint, idempotency_key, request_hash)
         VALUES ($1, 'supply-chain:POST', $2, $3)
         ON CONFLICT (user_id, endpoint, idempotency_key) DO NOTHING
         RETURNING user_id`,
        [user.id, idempotencyKey, requestHash],
      )

      if (reservation.rowCount !== 1) {
        const existing = await client.query<{
          request_hash: string
          response_status: number | null
          response_body: Record<string, unknown> | null
        }>(
          `SELECT request_hash, response_status, response_body
           FROM public.idempotency_keys
           WHERE user_id = $1 AND endpoint = 'supply-chain:POST' AND idempotency_key = $2
           FOR UPDATE`,
          [user.id, idempotencyKey],
        )
        const record = existing.rows[0]
        if (!record) throw new Error('Unable to retrieve the supply-chain idempotency record.')
        if (record.request_hash !== requestHash) return { kind: 'mismatch' as const }
        if (record.response_status !== null && record.response_body !== null) {
          return {
            kind: 'replay' as const,
            status: record.response_status,
            body: record.response_body,
          }
        }
        return { kind: 'pending' as const }
      }

      const result = await client.query<SupplyChainTransaction>(
        `INSERT INTO public.supply_chain_transactions
           (donation_id, from_entity, from_user_id, to_entity, to_user_id,
            to_location, supply_type, quantity, verification_photo_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, donation_id, from_entity, from_user_id, to_entity, to_user_id,
                   to_location, supply_type, quantity::float8 AS quantity,
                   timestamp::text AS timestamp, verification_photo_url`,
        [
          input.donation_id ?? null,
          input.from_entity,
          input.from_user_id ?? null,
          input.to_entity,
          input.to_user_id ?? null,
          input.to_location ?? null,
          input.supply_type,
          input.quantity,
          input.verification_photo_url ?? null,
        ],
      )
      const transaction = result.rows[0]
      if (!transaction) throw new Error('Neon did not return the supply-chain transaction.')

      const body = { transaction }
      const completed = await client.query(
        `UPDATE public.idempotency_keys
         SET response_status = 201, response_body = $4::jsonb
         WHERE user_id = $1 AND endpoint = 'supply-chain:POST' AND idempotency_key = $2 AND request_hash = $3`,
        [user.id, idempotencyKey, requestHash, JSON.stringify(body)],
      )
      if (completed.rowCount !== 1) {
        throw new Error('Unable to persist the supply-chain idempotency response.')
      }
      return { kind: 'created' as const, body }
    })

    if (result.kind === 'mismatch') {
      return NextResponse.json({ error: 'Idempotency-Key was already used with a different request' }, { status: 409 })
    }
    if (result.kind === 'pending') {
      return NextResponse.json({ error: 'An equivalent request is still in progress' }, { status: 409 })
    }
    return NextResponse.json(result.body, { status: result.kind === 'created' ? 201 : result.status })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-chain', context: 'Error in supply chain:' })
    return NextResponse.json({ error: 'Failed to process supply chain' }, { status: 500 })
  }
}
