import { createHash, randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { archiveCampaign, createCampaign, getCampaigns, updateCampaign } from '@/lib/db/campaigns'
import { completeIdempotency, reserveIdempotency } from '@/lib/db/idempotency'
import { errorLogger } from '@/lib/error-logger'
import { logger } from '@/lib/logger'
import { parseJson, rateLimit } from '@/lib/api-security'

const endpoint = '/api/campaigns'
const campaignIdSchema = z.string().uuid()
const idempotencyKeySchema = z.string().trim().min(1).max(255)

const createCampaignSchema = z.object({
  causeId: campaignIdSchema,
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  goalAmount: z.coerce.number().finite().positive().max(100_000_000).optional().nullable(),
  imageUrl: z.string().url().max(2048).optional().nullable(),
}).strict()

const updateCampaignSchema = createCampaignSchema.partial().extend({
  id: campaignIdSchema,
}).strict()

const deleteCampaignSchema = z.object({ id: campaignIdSchema }).strict()

const querySchema = z.object({
  id: campaignIdSchema.optional(),
  slug: z.string().trim().min(1).max(180).optional(),
  status: z.enum(['active', 'paused', 'completed', 'archived', 'all']).optional(),
  causeId: campaignIdSchema.optional(),
  featured: z.enum(['true', 'false']).optional(),
}).strict().refine((value) => !(value.id && value.slug), {
  message: 'Specify either id or slug, not both.',
})

function finish(
  response: NextResponse,
  requestId: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  startTime: number,
  userId?: string,
): NextResponse {
  response.headers.set('X-Request-Id', requestId)
  logger.apiResponse({
    requestId,
    endpoint,
    method,
    statusCode: response.status,
    durationMs: Date.now() - startTime,
    userId,
  })
  return response
}

function errorResponse(
  message: string,
  code: string,
  statusCode: number,
  requestId: string,
): NextResponse {
  return NextResponse.json(
    { error: message, code, statusCode, requestId },
    { status: statusCode, headers: { 'X-Request-Id': requestId } },
  )
}

async function reserveRequest(
  userId: string,
  request: NextRequest,
  body: unknown,
  requestId: string,
  method: 'POST' | 'PATCH',
): Promise<
  | { kind: 'continue'; key: string; hash: string }
  | { kind: 'replay'; response: NextResponse }
  | { kind: 'error'; response: NextResponse }
> {
  const keyResult = idempotencyKeySchema.safeParse(request.headers.get('idempotency-key'))
  if (!keyResult.success) {
    return {
      kind: 'error',
      response: errorResponse('A valid Idempotency-Key header is required.', 'INVALID_IDEMPOTENCY_KEY', 400, requestId),
    }
  }

  const key = keyResult.data
  const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex')
  const reservation = await reserveIdempotency(userId, `${endpoint}:${method}`, key, hash)

  if (reservation.kind === 'mismatch') {
    return {
      kind: 'error',
      response: errorResponse('This Idempotency-Key was already used with a different request.', 'IDEMPOTENCY_KEY_REUSED', 409, requestId),
    }
  }
  if (reservation.kind === 'replay') {
    return {
      kind: 'replay',
      response: NextResponse.json(reservation.body, { status: reservation.status }),
    }
  }

  return { kind: 'continue', key, hash }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()

  try {
    const limited = await rateLimit(request, 'campaigns:get', 30)
    if (limited) return finish(limited, requestId, 'GET', startTime)

    const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries())
    const parsed = querySchema.safeParse(rawQuery)
    if (!parsed.success) {
      return finish(errorResponse('Invalid campaign query.', 'INVALID_QUERY', 400, requestId), requestId, 'GET', startTime)
    }

    const filters = parsed.data
    const campaigns = await getCampaigns({
      id: filters.id,
      slug: filters.slug,
      status: filters.id || filters.slug ? 'all' : filters.status ?? 'active',
      causeId: filters.causeId,
      featured: filters.featured === undefined ? undefined : filters.featured === 'true',
    })
    if ((filters.id || filters.slug) && campaigns.length === 0) {
      return finish(errorResponse('Campaign not found', 'CAMPAIGN_NOT_FOUND', 404, requestId), requestId, 'GET', startTime)
    }
    return finish(
      NextResponse.json(filters.id || filters.slug ? campaigns[0] : campaigns),
      requestId,
      'GET',
      startTime,
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'GET', requestId })
    return finish(errorResponse('Failed to fetch campaigns.', 'CAMPAIGN_READ_FAILED', 500, requestId), requestId, 'GET', startTime)
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'campaigns:post', 20)
    if (limited) return finish(limited, requestId, 'POST', startTime)

    const user = await getCurrentApplicationUser()
    userId = user?.id
    if (!user) return finish(errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId), requestId, 'POST', startTime)
    if (user.role !== 'admin' && user.role !== 'moderator') {
      return finish(errorResponse('Insufficient permissions', 'FORBIDDEN', 403, requestId), requestId, 'POST', startTime, user.id)
    }

    const parsed = await parseJson(request, createCampaignSchema)
    if (parsed.error || !parsed.data) {
      return finish(parsed.error ?? errorResponse('Invalid request body.', 'INVALID_BODY', 400, requestId), requestId, 'POST', startTime, user.id)
    }
    const reservation = await reserveRequest(user.id, request, parsed.data, requestId, 'POST')
    if (reservation.kind === 'error') return finish(reservation.response, requestId, 'POST', startTime, user.id)
    if (reservation.kind === 'replay') return finish(reservation.response, requestId, 'POST', startTime, user.id)

    const campaign = await createCampaign({
      userId: user.id,
      causeId: parsed.data.causeId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      goalAmount: parsed.data.goalAmount == null ? null : Math.round(parsed.data.goalAmount * 100),
      imageUrl: parsed.data.imageUrl ?? null,
      idempotencySuffix: createHash('sha256')
        .update(`${reservation.key}:${reservation.hash}`)
        .digest('hex')
        .slice(0, 8),
    })
    if (!campaign) throw new Error('Neon did not return the created campaign.')
    await completeIdempotency(user.id, `${endpoint}:POST`, reservation.key, 201, campaign)
    return finish(NextResponse.json(campaign, { status: 201 }), requestId, 'POST', startTime, user.id)
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'POST', requestId, userId })
    return finish(errorResponse('Failed to create campaign.', 'CAMPAIGN_CREATE_FAILED', 500, requestId), requestId, 'POST', startTime, userId)
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'campaigns:patch', 20)
    if (limited) return finish(limited, requestId, 'PATCH', startTime)

    const user = await getCurrentApplicationUser()
    userId = user?.id
    if (!user) return finish(errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId), requestId, 'PATCH', startTime)

    const parsed = await parseJson(request, updateCampaignSchema)
    if (parsed.error || !parsed.data) {
      return finish(parsed.error ?? errorResponse('Invalid request body.', 'INVALID_BODY', 400, requestId), requestId, 'PATCH', startTime, user.id)
    }
    const reservation = await reserveRequest(user.id, request, parsed.data, requestId, 'PATCH')
    if (reservation.kind === 'error') return finish(reservation.response, requestId, 'PATCH', startTime, user.id)
    if (reservation.kind === 'replay') return finish(reservation.response, requestId, 'PATCH', startTime, user.id)

    const campaign = await updateCampaign({
      userId: user.id,
      campaignId: parsed.data.id,
      causeId: parsed.data.causeId,
      title: parsed.data.title,
      description: parsed.data.description,
      goalAmount: parsed.data.goalAmount === undefined
        ? undefined
        : parsed.data.goalAmount === null ? null : Math.round(parsed.data.goalAmount * 100),
      imageUrl: parsed.data.imageUrl,
    })
    if (!campaign) return finish(errorResponse('Campaign not found or not editable.', 'CAMPAIGN_NOT_FOUND', 404, requestId), requestId, 'PATCH', startTime, user.id)
    await completeIdempotency(user.id, `${endpoint}:PATCH`, reservation.key, 200, campaign)
    return finish(NextResponse.json(campaign), requestId, 'PATCH', startTime, user.id)
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'PATCH', requestId, userId })
    return finish(errorResponse('Failed to update campaign.', 'CAMPAIGN_UPDATE_FAILED', 500, requestId), requestId, 'PATCH', startTime, userId)
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'campaigns:delete', 20)
    if (limited) return finish(limited, requestId, 'DELETE', startTime)

    const user = await getCurrentApplicationUser()
    userId = user?.id
    if (!user) return finish(errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId), requestId, 'DELETE', startTime)

    const parsed = await parseJson(request, deleteCampaignSchema)
    if (parsed.error || !parsed.data) {
      return finish(parsed.error ?? errorResponse('Invalid request body.', 'INVALID_BODY', 400, requestId), requestId, 'DELETE', startTime, user.id)
    }
    await archiveCampaign(user.id, parsed.data.id)
    return finish(NextResponse.json({ success: true }), requestId, 'DELETE', startTime, user.id)
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'DELETE', requestId, userId })
    return finish(errorResponse('Failed to archive campaign.', 'CAMPAIGN_ARCHIVE_FAILED', 500, requestId), requestId, 'DELETE', startTime, userId)
  }
}
