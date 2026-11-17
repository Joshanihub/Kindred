import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { errorLogger } from '@/lib/error-logger'
import { logger } from '@/lib/logger'
import { withUserContext } from '@/lib/neon'
import { parseJson, rateLimit } from '@/lib/api-security'

const jsonValueSchema: z.ZodType<unknown> = z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
  z.null(),
  z.array(z.unknown()),
  z.record(z.string(), z.unknown()),
])

const skillsActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create_class'),
    skill_category: z.string().trim().min(2).max(80),
    skill_name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(3000).optional().nullable(),
    language_codes: z.array(z.string().trim().min(2).max(12)).max(20).optional().default(['en']),
    level: z.enum(['beginner', 'intermediate', 'advanced']).optional().nullable(),
    max_participants: z.number().int().positive().max(1000).optional().nullable(),
    schedule_json: jsonValueSchema.optional().nullable(),
  }).strict(),
  z.object({
    action: z.literal('enroll'),
    class_id: z.string().uuid(),
  }).strict(),
])

const skillsUpdateSchema = z.object({
  class_id: z.string().uuid().optional(),
  enrollment_id: z.string().uuid().optional(),
  description: z.string().trim().max(3000).optional(),
  max_participants: z.number().int().positive().max(1000).optional(),
  completion_status: z.enum(['enrolled', 'in_progress', 'completed', 'dropped']).optional(),
}).strict().superRefine((value, context) => {
  const targets = [value.class_id, value.enrollment_id].filter(Boolean)
  if (targets.length !== 1) {
    context.addIssue({ code: 'custom', message: 'Specify one class or enrollment.' })
  }
  if (
    value.description === undefined &&
    value.max_participants === undefined &&
    value.completion_status === undefined
  ) {
    context.addIssue({ code: 'custom', message: 'Provide an update.' })
  }
  if (value.class_id && value.completion_status !== undefined) {
    context.addIssue({ code: 'custom', message: 'Enrollment status cannot update a class.' })
  }
  if (value.enrollment_id && (value.description !== undefined || value.max_participants !== undefined)) {
    context.addIssue({ code: 'custom', message: 'Class details cannot update an enrollment.' })
  }
})

const skillsQuerySchema = z.object({
  endpoint: z.enum(['classes', 'enrollments']),
  category: z.string().trim().min(2).max(80).optional(),
}).strict()

const skillsDeleteSchema = z.object({
  type: z.enum(['class', 'enrollment']),
  id: z.string().uuid(),
}).strict()

type SkillClassRecord = {
  id: string
  instructor_id: string
  skill_category: string
  skill_name: string
  description: string | null
  language_codes: string[]
  level: string | null
  max_participants: number | null
  schedule_json: unknown
  created_at: string
}

type SkillEnrollmentRecord = {
  id: string
  class_id: string
  user_id: string
  completion_status: string
  enrolled_at: string
}

type JoinedEnrollmentRecord = {
  id: string
  class_id: string
  completion_status: string
  joined_class_id: string
  instructor_id: string
  skill_category: string
  skill_name: string
  description: string | null
  language_codes: string[]
  level: string | null
  max_participants: number | null
  class_created_at: string
}

const endpoint = '/api/skills'
type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

function finish(
  response: NextResponse,
  requestId: string,
  method: Method,
  startedAt: number,
  userId?: string,
) {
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

function errorResponse(message: string, status: number, code: string, requestId: string) {
  return NextResponse.json(
    { error: message, code, statusCode: status, requestId },
    { status, headers: { 'X-Request-Id': requestId } },
  )
}

function logError(error: unknown, request: NextRequest, method: Method, requestId: string, userId?: string) {
  errorLogger.logServerError(error, {
    endpoint,
    method,
    requestId,
    userId,
  })
}

function safeFailure(
  error: unknown,
  request: NextRequest,
  method: Method,
  requestId: string,
  startedAt: number,
  userId?: string,
) {
  logError(error, request, method, requestId, userId)
  return finish(
    errorResponse('Skills service is unavailable.', 503, 'SKILLS_SERVICE_UNAVAILABLE', requestId),
    requestId,
    method,
    startedAt,
    userId,
  )
}

async function getActor() {
  const user = await getCurrentApplicationUser()
  return user
}

export async function GET(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined
  logger.apiRequest({ requestId, endpoint, method: 'GET', rlsEnforced: true })

  try {
    const limited = await rateLimit(request, 'skills:get', 30)
    if (limited) return finish(limited, requestId, 'GET', startedAt)

    const query = skillsQuerySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!query.success) {
      return finish(errorResponse('Invalid query parameters.', 400, 'INVALID_QUERY', requestId), requestId, 'GET', startedAt)
    }

    const actor = await getActor()
    userId = actor?.id
    if (query.data.endpoint === 'classes') {
      const result = await withUserContext(actor?.id ?? null, (client) =>
        client.query<SkillClassRecord>(
          `SELECT id, instructor_id, skill_category, skill_name, description,
                  language_codes, level, max_participants, schedule_json, created_at::text AS created_at
           FROM public.skill_classes
           WHERE status IN ('published', 'active')
             AND ($1::text IS NULL OR skill_category = $1)
           ORDER BY created_at DESC
           LIMIT 100`,
          [query.data.category ?? null],
        ),
      )
      return finish(NextResponse.json({ classes: result.rows }), requestId, 'GET', startedAt, userId)
    }

    if (!actor) {
      return finish(errorResponse('Unauthorized', 401, 'UNAUTHORIZED', requestId), requestId, 'GET', startedAt)
    }

    const result = await withUserContext(actor.id, (client) =>
      client.query<JoinedEnrollmentRecord>(
        `SELECT enrollment.id, enrollment.class_id, enrollment.completion_status,
                class_row.id AS joined_class_id, class_row.instructor_id,
                class_row.skill_category, class_row.skill_name, class_row.description,
                class_row.language_codes, class_row.level, class_row.max_participants,
                class_row.created_at::text AS class_created_at
         FROM public.skill_enrollments enrollment
         JOIN public.skill_classes class_row ON class_row.id = enrollment.class_id
         WHERE enrollment.user_id = $1
         ORDER BY enrollment.enrolled_at DESC
         LIMIT 100`,
        [actor.id],
      ),
    )
    const enrollments = result.rows.map((row) => ({
      id: row.id,
      class_id: row.class_id,
      completion_status: row.completion_status,
      class: {
        id: row.joined_class_id,
        instructor_id: row.instructor_id,
        skill_category: row.skill_category,
        skill_name: row.skill_name,
        description: row.description,
        language_codes: row.language_codes,
        level: row.level,
        max_participants: row.max_participants,
        created_at: row.class_created_at,
      },
    }))
    return finish(NextResponse.json({ enrollments }), requestId, 'GET', startedAt, userId)
  } catch (error) {
    return safeFailure(error, request, 'GET', requestId, startedAt, userId)
  }
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined
  logger.apiRequest({ requestId, endpoint, method: 'POST', rlsEnforced: true })

  try {
    const limited = await rateLimit(request, 'skills:post', 30)
    if (limited) return finish(limited, requestId, 'POST', startedAt)

    const actor = await getActor()
    userId = actor?.id
    if (!actor) {
      return finish(errorResponse('Unauthorized', 401, 'UNAUTHORIZED', requestId), requestId, 'POST', startedAt)
    }

    const parsed = await parseJson(request, skillsActionSchema)
    if (parsed.error || !parsed.data) {
      const status = parsed.error?.status ?? 400
      return finish(
        errorResponse(
          status === 403 ? 'Request origin could not be verified.' : 'Invalid request body.',
          status,
          status === 403 ? 'FORBIDDEN' : 'INVALID_BODY',
          requestId,
        ),
        requestId,
        'POST',
        startedAt,
        userId,
      )
    }
    const action = parsed.data

    if (action.action === 'create_class') {
      const result = await withUserContext(actor.id, (client) =>
        client.query<SkillClassRecord>(
          `INSERT INTO public.skill_classes
             (instructor_id, skill_category, skill_name, description, language_codes,
              level, max_participants, schedule_json, is_free, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, true, 'published')
           RETURNING id, instructor_id, skill_category, skill_name, description,
                     language_codes, level, max_participants, schedule_json,
                     created_at::text AS created_at`,
          [
            actor.id,
            action.skill_category,
            action.skill_name,
            action.description ?? null,
            action.language_codes,
            action.level ?? null,
            action.max_participants ?? null,
            action.schedule_json === undefined || action.schedule_json === null
              ? null
              : JSON.stringify(action.schedule_json),
          ],
        ),
      )
      return finish(
        NextResponse.json({ class: result.rows[0] }, { status: 201 }),
        requestId,
        'POST',
        startedAt,
        userId,
      )
    }

    const enrollment = await withUserContext(actor.id, async (client) => {
      const classResult = await client.query<{ status: string; max_participants: number | null }>(
        `SELECT status, max_participants
         FROM public.skill_classes
         WHERE id = $1 AND status IN ('published', 'active')
         FOR UPDATE`,
        [action.class_id],
      )
      const skillClass = classResult.rows[0]
      if (!skillClass) return { conflict: 'unavailable' as const }

      if (skillClass.max_participants !== null) {
        const capacity = await client.query<{ enrolled: number }>(
          `SELECT count(*)::int AS enrolled
           FROM public.skill_enrollments
           WHERE class_id = $1 AND completion_status <> 'dropped'`,
          [action.class_id],
        )
        if ((capacity.rows[0]?.enrolled ?? 0) >= skillClass.max_participants) {
          return { conflict: 'full' as const }
        }
      }

      const result = await client.query<SkillEnrollmentRecord>(
        `INSERT INTO public.skill_enrollments (class_id, user_id, completion_status)
         VALUES ($1, $2, 'enrolled')
         ON CONFLICT (class_id, user_id) DO NOTHING
         RETURNING id, class_id, user_id, completion_status, enrolled_at::text AS enrolled_at`,
        [action.class_id, actor.id],
      )
      return result.rows[0]
        ? { enrollment: result.rows[0] }
        : { conflict: 'already_enrolled' as const }
    })
    if ('conflict' in enrollment) {
      return finish(errorResponse(
        enrollment.conflict === 'full'
          ? 'This class has reached capacity.'
          : 'This class is unavailable or you are already enrolled.',
        409,
        'ENROLLMENT_CONFLICT',
        requestId,
      ), requestId, 'POST', startedAt, userId)
    }
    return finish(
      NextResponse.json({ enrollment: enrollment.enrollment }, { status: 201 }),
      requestId,
      'POST',
      startedAt,
      userId,
    )
  } catch (error) {
    return safeFailure(error, request, 'POST', requestId, startedAt, userId)
  }
}

export async function PATCH(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined
  logger.apiRequest({ requestId, endpoint, method: 'PATCH', rlsEnforced: true })

  try {
    const limited = await rateLimit(request, 'skills:patch', 20)
    if (limited) return finish(limited, requestId, 'PATCH', startedAt)

    const actor = await getActor()
    userId = actor?.id
    if (!actor) {
      return finish(errorResponse('Unauthorized', 401, 'UNAUTHORIZED', requestId), requestId, 'PATCH', startedAt)
    }

    const parsed = await parseJson(request, skillsUpdateSchema)
    if (parsed.error || !parsed.data) {
      const status = parsed.error?.status ?? 400
      return finish(
        errorResponse(
          status === 403 ? 'Request origin could not be verified.' : 'Invalid request body.',
          status,
          status === 403 ? 'FORBIDDEN' : 'INVALID_BODY',
          requestId,
        ),
        requestId,
        'PATCH',
        startedAt,
        userId,
      )
    }
    const update = parsed.data

    const result = await withUserContext(actor.id, (client) => {
      if (update.class_id) {
        return client.query<SkillClassRecord | SkillEnrollmentRecord>(
          `UPDATE public.skill_classes
           SET description = COALESCE($3, description),
               max_participants = COALESCE($4, max_participants),
               updated_at = now()
           WHERE id = $1 AND instructor_id = $2
             AND ($4::integer IS NULL OR $4 >= (
               SELECT count(*)::integer FROM public.skill_enrollments
               WHERE class_id = $1 AND completion_status <> 'dropped'
             ))
           RETURNING id, instructor_id, skill_category, skill_name, description,
                     language_codes, level, max_participants, schedule_json,
                     created_at::text AS created_at`,
          [
            update.class_id,
            actor.id,
            update.description ?? null,
            update.max_participants ?? null,
          ],
        )
      }
      return client.query<SkillClassRecord | SkillEnrollmentRecord>(
        `UPDATE public.skill_enrollments
         SET completion_status = $3,
             completed_at = CASE WHEN $3 = 'completed' THEN now() ELSE completed_at END
         WHERE id = $1 AND user_id = $2
         RETURNING id, class_id, user_id, completion_status, enrolled_at::text AS enrolled_at`,
        [update.enrollment_id, actor.id, update.completion_status],
      )
    })
    const row = result.rows[0]
    if (!row) {
      return finish(
        errorResponse('Skills record not found or update is not permitted.', 404, 'NOT_FOUND', requestId),
        requestId,
        'PATCH',
        startedAt,
        userId,
      )
    }
    return finish(
      NextResponse.json(update.class_id ? { class: row } : { enrollment: row }),
      requestId,
      'PATCH',
      startedAt,
      userId,
    )
  } catch (error) {
    return safeFailure(error, request, 'PATCH', requestId, startedAt, userId)
  }
}

export async function DELETE(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = request.headers.get('x-request-id') || randomUUID()
  let userId: string | undefined
  logger.apiRequest({ requestId, endpoint, method: 'DELETE', rlsEnforced: true })

  try {
    const limited = await rateLimit(request, 'skills:delete', 10)
    if (limited) return finish(limited, requestId, 'DELETE', startedAt)

    const actor = await getActor()
    userId = actor?.id
    if (!actor) {
      return finish(errorResponse('Unauthorized', 401, 'UNAUTHORIZED', requestId), requestId, 'DELETE', startedAt)
    }

    const query = skillsDeleteSchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    )
    if (!query.success) {
      return finish(errorResponse('Invalid query parameters.', 400, 'INVALID_QUERY', requestId), requestId, 'DELETE', startedAt, userId)
    }

    const result = await withUserContext(actor.id, (client) =>
      query.data.type === 'class'
        ? client.query<{ id: string }>(
          'DELETE FROM public.skill_classes WHERE id = $1 AND instructor_id = $2 RETURNING id',
          [query.data.id, actor.id],
        )
        : client.query<{ id: string }>(
          'DELETE FROM public.skill_enrollments WHERE id = $1 AND user_id = $2 RETURNING id',
          [query.data.id, actor.id],
        ),
    )
    if (!result.rows[0]) {
      return finish(errorResponse('Skills record not found.', 404, 'NOT_FOUND', requestId), requestId, 'DELETE', startedAt, userId)
    }
    return finish(NextResponse.json({ success: true }), requestId, 'DELETE', startedAt, userId)
  } catch (error) {
    return safeFailure(error, request, 'DELETE', requestId, startedAt, userId)
  }
}
