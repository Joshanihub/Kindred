import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { parseJson, rateLimit } from '@/lib/api-security'
import {
  createAwarenessUpdate,
  getAwarenessUpdates,
} from '@/lib/db/awareness-updates'
import { errorLogger } from '@/lib/error-logger'
import { logger } from '@/lib/logger'
import { z } from 'zod'

const endpoint = '/api/awareness-updates'
const querySchema = z.object({
  causeId: z.string().uuid().optional(),
  featured: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
}).strict()

const createAwarenessSchema = z.object({
  causeId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(10).max(10_000),
  summary: z.string().trim().max(500).optional().nullable(),
  sourceName: z.string().trim().max(160).optional().nullable(),
  sourceUrl: z.string().url().max(2048)
    .refine((value) => /^https?:\/\//i.test(value))
    .optional()
    .nullable(),
  impactMetric: z.string().trim().max(160).optional().nullable(),
}).strict()

function finish(
  response: NextResponse,
  requestId: string,
  method: 'GET' | 'POST',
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

export async function GET(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()

  try {
    const limited = await rateLimit(request, 'awareness-updates:get', 60)
    if (limited) return finish(limited, requestId, 'GET', startTime)

    const parsed = querySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!parsed.success) {
      return finish(
        errorResponse('Invalid awareness update query.', 'INVALID_QUERY', 400, requestId),
        requestId,
        'GET',
        startTime,
      )
    }

    const updates = await getAwarenessUpdates({
      causeId: parsed.data.causeId,
      featured: parsed.data.featured === undefined
        ? undefined
        : parsed.data.featured === 'true',
      limit: parsed.data.limit,
    })
    return finish(
      NextResponse.json(updates),
      requestId,
      'GET',
      startTime,
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'GET', requestId })
    return finish(
      errorResponse('Failed to fetch awareness updates.', 'AWARENESS_READ_FAILED', 500, requestId),
      requestId,
      'GET',
      startTime,
    )
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'awareness-updates:post', 20)
    if (limited) return finish(limited, requestId, 'POST', startTime)

    const user = await getCurrentApplicationUser()
    userId = user?.id
    if (!user) {
      return finish(
        errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId),
        requestId,
        'POST',
        startTime,
      )
    }
    if (user.role !== 'admin' && user.role !== 'moderator') {
      return finish(
        errorResponse('Insufficient permissions.', 'FORBIDDEN', 403, requestId),
        requestId,
        'POST',
        startTime,
        user.id,
      )
    }

    const parsed = await parseJson(request, createAwarenessSchema)
    if (parsed.error || !parsed.data) {
      return finish(
        parsed.error ?? errorResponse('Invalid request body.', 'INVALID_BODY', 400, requestId),
        requestId,
        'POST',
        startTime,
        user.id,
      )
    }

    const update = await createAwarenessUpdate(user.id, {
      causeId: parsed.data.causeId,
      title: parsed.data.title,
      content: parsed.data.content,
      summary: parsed.data.summary ?? null,
      sourceName: parsed.data.sourceName ?? null,
      sourceUrl: parsed.data.sourceUrl ?? null,
      impactMetric: parsed.data.impactMetric ?? null,
    })
    if (!update) {
      return finish(
        errorResponse('Cause not found.', 'CAUSE_NOT_FOUND', 404, requestId),
        requestId,
        'POST',
        startTime,
        user.id,
      )
    }

    return finish(
      NextResponse.json(update, { status: 201 }),
      requestId,
      'POST',
      startTime,
      user.id,
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint, method: 'POST', requestId, userId })
    return finish(
      errorResponse('Failed to create awareness update.', 'AWARENESS_CREATE_FAILED', 500, requestId),
      requestId,
      'POST',
      startTime,
      userId,
    )
  }
}
