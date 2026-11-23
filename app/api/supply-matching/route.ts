import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { withUserContext } from '@/lib/neon'
import { listSupplyOffers, listSupplyRequests } from '@/lib/db/supply-matching'
import { inngest } from '@/inngest/client'
import { parseJson, rateLimit } from '@/lib/api-security'
import { z } from 'zod'

const supplyListingSchema = z.object({
  supply_type: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().finite().positive(),
  unit: z.string().trim().min(1).max(40),
  location_name: z.string().trim().min(2).max(180),
  latitude: z.coerce.number().finite().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().finite().min(-180).max(180).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  urgency_level: z.string().trim().max(40).optional().nullable(),
  crisis_id: z.string().uuid().optional().nullable(),
  type: z.enum(['request', 'offer']),
})

const matchSchema = z.object({
  request_id: z.string().uuid(),
  offer_id: z.string().uuid(),
  quantity_matched: z.coerce.number().finite().positive(),
})

const supplyUpdateSchema = z.object({
  supply_id: z.string().uuid(),
  status: z.enum([
    'open', 'available', 'matched', 'completed', 'fulfilled', 'delivered', 'expired', 'cancelled',
  ]).optional(),
  quantity: z.coerce.number().finite().positive().optional(),
  description: z.string().trim().max(2000).optional(),
})

const listQuerySchema = z.object({ type: z.enum(['requests', 'offers']).default('requests') })

type SupplyItem = {
  id: string
  crisis_id: string | null
  user_id?: string
  supplier_id?: string
  supply_type: string
  quantity: number
  unit: string
  urgency_level: string | null
  location_name: string
  latitude: number | null
  longitude: number | null
  description: string | null
  status: string
  created_at: string
  updated_at: string
}

type SupplyMatch = {
  id: string
  request_id: string
  offer_id: string
  quantity_matched: number
  status: string
  matched_at: string
  matched_by: string
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-matching:get', 60)
    if (limited) return limited

    const parsedQuery = listQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
    if (!parsedQuery.success) return NextResponse.json({ error: 'Invalid supply list type' }, { status: 400 })

    const isRequestList = parsedQuery.data.type === 'requests'
    const data = isRequestList ? await listSupplyRequests() : await listSupplyOffers()

    return NextResponse.json({
      [isRequestList ? 'requests' : 'offers']: data,
    })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error fetching supplies:' })
    return NextResponse.json(
      { error: 'Failed to fetch supplies' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-matching:post', 30)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    const parsed = await parseJson(request, supplyListingSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const input = parsed.data
    const item = await withUserContext(user.id, async (client) => {
      const result = input.type === 'request'
        ? await client.query<SupplyItem>(
          `INSERT INTO public.supply_requests
             (crisis_id, user_id, supply_type, quantity, unit, urgency_level, location_name,
              latitude, longitude, description, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'open', $2)
           RETURNING id, crisis_id, user_id, supply_type, quantity::float8 AS quantity, unit,
                     urgency_level, location_name, latitude, longitude, description, status,
                     created_at, updated_at`,
          [input.crisis_id ?? null, user.id, input.supply_type, input.quantity, input.unit,
            input.urgency_level ?? 'medium', input.location_name, input.latitude ?? null,
            input.longitude ?? null, input.description ?? null],
        )
        : await client.query<SupplyItem>(
          `INSERT INTO public.supply_offers
             (crisis_id, supplier_id, supply_type, quantity, unit, location_name,
              latitude, longitude, description, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'available', $2)
           RETURNING id, crisis_id, supplier_id, supply_type, quantity::float8 AS quantity, unit,
                     NULL::text AS urgency_level, location_name, latitude, longitude, description,
                     status, created_at, updated_at`,
          [input.crisis_id ?? null, user.id, input.supply_type, input.quantity, input.unit,
            input.location_name, input.latitude ?? null, input.longitude ?? null, input.description ?? null],
        )
      return result.rows[0]
    })

    if (!item) return NextResponse.json({ error: 'Failed to create supply listing' }, { status: 500 })

    let matchingQueued = true
    try {
      await inngest.send({
        id: `supply-match:${item.id}`,
        name: 'supply.created',
        data: { crisis_id: item.crisis_id ?? 'global', supply_id: item.id },
      })
    } catch (error) {
      matchingQueued = false
      errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Unable to queue automatic matching' })
    }

    return NextResponse.json({ item, matching_queued: matchingQueued }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error creating supply:' })
    return NextResponse.json(
      { error: 'Failed to create supply listing' },
      { status: 500 }
    )
  }
}

// Match supplies endpoint
export async function PUT(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-matching:put', 30)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    const parsed = await parseJson(request, matchSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { request_id, offer_id, quantity_matched } = parsed.data
    const result = await withUserContext(user.id, async (client) => {
      const requestResult = await client.query<{
        request_id: string
        user_id: string
        supply_type: string
        quantity: number
        unit: string
        status: string
      }>(
        `SELECT id AS request_id, user_id, supply_type, quantity::float8 AS quantity, unit, status
         FROM public.supply_requests
         WHERE id = $1
         FOR UPDATE`,
        [request_id],
      )
      const requestRow = requestResult.rows[0]
      if (!requestRow || requestRow.status !== 'open') return { kind: 'not-found' as const }

      const offerResult = await client.query<{
        offer_id: string
        supplier_id: string
        supply_type: string
        quantity: number
        unit: string
        status: string
      }>(
        `SELECT id AS offer_id, supplier_id, supply_type, quantity::float8 AS quantity, unit, status
         FROM public.supply_offers
         WHERE id = $1
         FOR UPDATE`,
        [offer_id],
      )
      const offerRow = offerResult.rows[0]
      if (!offerRow || offerRow.status !== 'available'
        || requestRow.supply_type.trim().toLowerCase() !== offerRow.supply_type.trim().toLowerCase()
        || requestRow.unit.trim().toLowerCase() !== offerRow.unit.trim().toLowerCase()
        || (requestRow.user_id !== user.id && offerRow.supplier_id !== user.id)) {
        return { kind: 'not-found' as const }
      }

      const balanceResult = await client.query<{
        request_remaining: number
        offer_remaining: number
      }>(
        `SELECT
           GREATEST(r.quantity - COALESCE((
             SELECT SUM(m.quantity_matched) FROM public.supply_matches m
             WHERE m.request_id = r.id AND m.status IN ('pending', 'confirmed', 'in_transit', 'delivered')
           ), 0), 0)::float8 AS request_remaining,
           GREATEST(o.quantity - COALESCE((
             SELECT SUM(m.quantity_matched) FROM public.supply_matches m
             WHERE m.offer_id = o.id AND m.status IN ('pending', 'confirmed', 'in_transit', 'delivered')
           ), 0), 0)::float8 AS offer_remaining
         FROM public.supply_requests r
         JOIN public.supply_offers o ON o.id = $2
         WHERE r.id = $1`,
        [request_id, offer_id],
      )
      const balances = balanceResult.rows[0]
      if (!balances || quantity_matched > balances.request_remaining
        || quantity_matched > balances.offer_remaining) {
        return { kind: 'insufficient' as const }
      }

      const inserted = await client.query<SupplyMatch>(
        `INSERT INTO public.supply_matches (request_id, offer_id, quantity_matched, status, matched_by)
         VALUES ($1, $2, $3, 'pending', $4)
         ON CONFLICT DO NOTHING
         RETURNING id, request_id, offer_id, quantity_matched::float8 AS quantity_matched,
                   status, matched_at, matched_by`,
        [request_id, offer_id, quantity_matched, user.id],
      )
      return inserted.rows[0]
        ? { kind: 'created' as const, match: inserted.rows[0] }
        : { kind: 'duplicate' as const }
    })

    if (result.kind === 'not-found') return NextResponse.json({ error: 'Compatible supply pair not found' }, { status: 404 })
    if (result.kind === 'insufficient') return NextResponse.json({ error: 'Requested quantity exceeds available supply' }, { status: 409 })
    if (result.kind === 'duplicate') return NextResponse.json({ error: 'This supply pair is already matched' }, { status: 409 })
    return NextResponse.json({ match: result.match }, { status: 201 })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error matching supplies:' })
    return NextResponse.json(
      { error: 'Failed to match supplies' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-matching:patch', 20)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    const parsed = await parseJson(request, supplyUpdateSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { supply_id, status, quantity, description } = parsed.data
    const item = await withUserContext(user.id, async (client) => {
      const requestRow = await client.query<SupplyItem>(
        `SELECT id, status FROM public.supply_requests WHERE id = $1 AND user_id = $2 FOR UPDATE`,
        [supply_id, user.id],
      )
      if (requestRow.rows[0]) {
        if (status && !['open', 'matched', 'completed', 'fulfilled', 'cancelled'].includes(status)) return null
        const updated = await client.query<SupplyItem>(
          `UPDATE public.supply_requests
           SET status = COALESCE($3, status), quantity = COALESCE($4, quantity),
               description = COALESCE($5, description), updated_at = now()
           WHERE id = $1 AND user_id = $2
           RETURNING id, crisis_id, user_id, supply_type, quantity::float8 AS quantity, unit,
                     urgency_level, location_name, latitude, longitude, description, status,
                     created_at, updated_at`,
          [supply_id, user.id, status ?? null, quantity ?? null, description ?? null],
        )
        return updated.rows[0] ?? null
      }

      const offerRow = await client.query<SupplyItem>(
        `SELECT id, status FROM public.supply_offers WHERE id = $1 AND supplier_id = $2 FOR UPDATE`,
        [supply_id, user.id],
      )
      if (!offerRow.rows[0]
        || (status && !['available', 'matched', 'delivered', 'expired', 'completed', 'cancelled'].includes(status))) {
        return null
      }
      const updated = await client.query<SupplyItem>(
        `UPDATE public.supply_offers
         SET status = COALESCE($3, status), quantity = COALESCE($4, quantity),
             description = COALESCE($5, description), updated_at = now()
         WHERE id = $1 AND supplier_id = $2
         RETURNING id, crisis_id, supplier_id, supply_type, quantity::float8 AS quantity, unit,
                   NULL::text AS urgency_level, location_name, latitude, longitude, description,
                   status, created_at, updated_at`,
        [supply_id, user.id, status ?? null, quantity ?? null, description ?? null],
      )
      return updated.rows[0] ?? null
    })

    if (!item) return NextResponse.json({ error: 'Supply listing not found or update is invalid' }, { status: 404 })
    return NextResponse.json({ item })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error updating supply:' })
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid payload', details: error.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update supply' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const limited = await rateLimit(request, 'supply-matching:delete', 10)
    if (limited) return limited

    const user = await getCurrentApplicationUser()
    if (!user) return unauthorized()

    const parsedQuery = z.object({ id: z.string().uuid() }).safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    )
    if (!parsedQuery.success) return NextResponse.json({ error: 'A valid id is required' }, { status: 400 })

    const deleted = await withUserContext(user.id, async (client) => {
      const requestDelete = await client.query(
        `DELETE FROM public.supply_requests WHERE id = $1 AND user_id = $2 RETURNING id`,
        [parsedQuery.data.id, user.id],
      )
      if (requestDelete.rowCount) return true
      const offerDelete = await client.query(
        `DELETE FROM public.supply_offers WHERE id = $1 AND supplier_id = $2 RETURNING id`,
        [parsedQuery.data.id, user.id],
      )
      return Boolean(offerDelete.rowCount)
    })
    if (!deleted) return NextResponse.json({ error: 'Supply listing not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'supply-matching', context: 'Error deleting supply:' })
    return NextResponse.json({ error: 'Failed to delete supply' }, { status: 500 })
  }
}
