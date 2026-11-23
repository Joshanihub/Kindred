import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { AuthConfigurationError } from '@/lib/auth/server'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  createVolunteerEvent,
  getUserVolunteerRegistrations,
  getVolunteerEvents,
  logVolunteerHours,
  registerForVolunteerEvent,
} from '@/lib/db/volunteers'
import { errorLogger } from '@/lib/error-logger'
import { logger } from '@/lib/logger'
import { parseJson, rateLimit } from '@/lib/api-security'

const endpoint = '/api/volunteer'
const uuidSchema = z.string().uuid()

const querySchema = z.object({
  eventId: uuidSchema.optional(),
  userId: uuidSchema.optional(),
  causeId: uuidSchema.optional(),
}).strict().refine(
  (query) => Number(Boolean(query.eventId)) + Number(Boolean(query.userId)) +
    Number(Boolean(query.causeId)) <= 1,
  { message: 'Specify only one volunteer filter.' },
)

const volunteerActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    causeId: uuidSchema,
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(3000).optional().nullable(),
    location: z.string().trim().max(180).optional().nullable(),
    eventDate: z.string().datetime(),
    durationMinutes: z.coerce.number().int().positive().max(1440).optional().nullable(),
    neededVolunteers: z.coerce.number().int().positive().max(10000).optional().default(1),
    impactDescription: z.string().trim().max(2000).optional().nullable(),
    category: z.string().trim().max(80).optional().nullable(),
    skillsRequired: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  }).strict(),
  z.object({
    action: z.literal('register'),
    eventId: uuidSchema,
  }).strict(),
  z.object({
    action: z.literal('logHours'),
    registrationId: uuidSchema,
    hours: z.coerce.number().finite().min(0).max(24),
  }).strict(),
])

type Method = 'GET' | 'POST'

function finish(
  response: NextResponse,
  requestId: string,
  method: Method,
  startedAt: number,
  userId?: string,
): NextResponse {
  response.headers.set('X-Request-Id', requestId)
  logger.apiResponse({
    requestId,
    endpoint,
    method,
    statusCode: response.status,
    durationMs: Date.now() - startedAt,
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

function handleError(
  error: unknown,
  requestId: string,
  method: Method,
  startedAt: number,
  userId?: string,
): NextResponse {
  errorLogger.logServerError(error, { endpoint, method, requestId, userId })
  const isAuthConfigurationError = error instanceof AuthConfigurationError
  return finish(
    errorResponse(
      isAuthConfigurationError
        ? 'Authentication is not configured on this deployment.'
        : 'An error occurred processing your request.',
      isAuthConfigurationError ? 'AUTH_CONFIGURATION_MISSING' : 'VOLUNTEER_REQUEST_FAILED',
      isAuthConfigurationError ? 503 : 500,
      requestId,
    ),
    requestId,
    method,
    startedAt,
    userId,
  )
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'volunteer:get', 30)
    if (limited) return finish(limited, requestId, 'GET', startedAt)

    const parsedQuery = querySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!parsedQuery.success) {
      return finish(
        errorResponse('Invalid volunteer query.', 'INVALID_QUERY', 400, requestId),
        requestId,
        'GET',
        startedAt,
      )
    }

    const query = parsedQuery.data
    if (query.userId) {
      const user = await getCurrentApplicationUser()
      userId = user?.id
      if (!user) {
        return finish(errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId), requestId, 'GET', startedAt)
      }
      if (query.userId !== user.id) {
        return finish(errorResponse('Insufficient permissions', 'FORBIDDEN', 403, requestId), requestId, 'GET', startedAt, user.id)
      }

      const registrations = await getUserVolunteerRegistrations(user.id)
      return finish(NextResponse.json(registrations), requestId, 'GET', startedAt, user.id)
    }

    const events = await getVolunteerEvents({
      eventId: query.eventId,
      causeId: query.causeId,
    })
    if (query.eventId && events.length === 0) {
      return finish(errorResponse('Volunteer event not found.', 'EVENT_NOT_FOUND', 404, requestId), requestId, 'GET', startedAt)
    }

    return finish(
      NextResponse.json(query.eventId ? events[0] : events),
      requestId,
      'GET',
      startedAt,
    )
  } catch (error: unknown) {
    return handleError(error, requestId, 'GET', startedAt, userId)
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined

  try {
    const limited = await rateLimit(request, 'volunteer:post', 30)
    if (limited) return finish(limited, requestId, 'POST', startedAt)

    const user = await getCurrentApplicationUser()
    userId = user?.id
    if (!user) {
      return finish(errorResponse('Unauthorized', 'UNAUTHORIZED', 401, requestId), requestId, 'POST', startedAt)
    }

    const parsed = await parseJson(request, volunteerActionSchema)
    if (parsed.error || !parsed.data) {
      return finish(
        parsed.error ?? errorResponse('Invalid request body.', 'INVALID_BODY', 400, requestId),
        requestId,
        'POST',
        startedAt,
        user.id,
      )
    }

    const action = parsed.data
    if (action.action === 'create') {
      const event = await createVolunteerEvent({
        userId: user.id,
        causeId: action.causeId,
        title: action.title,
        description: action.description ?? null,
        location: action.location ?? null,
        eventDate: action.eventDate,
        durationMinutes: action.durationMinutes ?? null,
        neededVolunteers: action.neededVolunteers ?? 1,
        impactDescription: action.impactDescription ?? null,
        category: action.category ?? null,
        skillsRequired: action.skillsRequired ?? [],
      })
      if (!event) throw new Error('Neon did not return the volunteer event.')
      return finish(NextResponse.json(event, { status: 201 }), requestId, 'POST', startedAt, user.id)
    }

    if (action.action === 'register') {
      const outcome = await registerForVolunteerEvent(user.id, action.eventId)
      if (outcome.kind === 'not_found') {
        return finish(errorResponse('Volunteer event not found.', 'EVENT_NOT_FOUND', 404, requestId), requestId, 'POST', startedAt, user.id)
      }
      if (outcome.kind === 'already_registered') {
        return finish(errorResponse('Already registered for this event.', 'ALREADY_REGISTERED', 409, requestId), requestId, 'POST', startedAt, user.id)
      }
      if (outcome.kind === 'event_full') {
        return finish(errorResponse('Volunteer event is full.', 'EVENT_FULL', 409, requestId), requestId, 'POST', startedAt, user.id)
      }
      if (outcome.kind === 'event_closed') {
        return finish(errorResponse('Volunteer registration is closed.', 'EVENT_CLOSED', 409, requestId), requestId, 'POST', startedAt, user.id)
      }
      return finish(NextResponse.json(outcome.registration, { status: 201 }), requestId, 'POST', startedAt, user.id)
    }

    const registration = await logVolunteerHours({
      userId: user.id,
      registrationId: action.registrationId,
      hours: action.hours,
    })
    if (!registration) {
      return finish(errorResponse('Volunteer registration not found.', 'REGISTRATION_NOT_FOUND', 404, requestId), requestId, 'POST', startedAt, user.id)
    }
    return finish(NextResponse.json(registration), requestId, 'POST', startedAt, user.id)
  } catch (error: unknown) {
    return handleError(error, requestId, 'POST', startedAt, userId)
  }
}
