import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { AuthConfigurationError, getAuth } from '@/lib/auth/server'
import { getApplicationUserId } from '@/lib/auth/user-id'
import { errorLogger } from '@/lib/error-logger'
import { withUserContext } from '@/lib/neon'
import { rateLimit } from '@/lib/api-security'

const profileSchema = z.object({
  display_name: z.string().trim().min(1).max(120).optional(),
  avatar_url: z.string().url().max(2048).nullable().optional(),
  bio: z.string().max(2000).nullable().optional(),
  country_code: z.string().regex(/^[A-Z]{2}$/).nullable().optional(),
  language: z.string().min(2).max(5).optional(),
  is_volunteer: z.boolean().optional(),
}).strict()

type ProfileRow = {
  id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  country_code: string | null
  language: string
  is_volunteer: boolean
  is_verified: boolean
  role: 'user' | 'moderator' | 'admin'
  created_at: string
  updated_at: string
}

type ProfileResult = {
  response: NextResponse | null
  profile: ProfileRow | null | undefined
  requestId: string
}

function errorResponse(message: string, status: number, requestId: string) {
  return NextResponse.json(
    { error: message, code: status === 401 ? 'UNAUTHORIZED' : 'REQUEST_FAILED', statusCode: status, requestId },
    { status, headers: { 'X-Request-Id': requestId } }
  )
}

async function getProfile(request: NextRequest): Promise<ProfileResult> {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
  const session = await getAuth().api.getSession({ headers: request.headers })
  const authUser = session?.user

  if (!authUser?.id || !authUser.email) {
    return { response: errorResponse('Unauthorized', 401, requestId), profile: null, requestId }
  }

  const appUserId = getApplicationUserId(authUser.id)
  const result = await withUserContext(appUserId, (client) => client.query<ProfileRow>(
    `INSERT INTO public.users (id, auth_user_id, email, display_name)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (auth_user_id) DO UPDATE
     SET email = EXCLUDED.email,
         display_name = COALESCE(public.users.display_name, EXCLUDED.display_name),
         updated_at = now()
     RETURNING id, email, display_name, avatar_url, bio, country_code, language,
               is_volunteer, is_verified, role, created_at, updated_at`,
    [appUserId, authUser.id, authUser.email, authUser.name || null]
  ))

  return { response: null, profile: result.rows[0], requestId }
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'api:me:read', 60, 60_000)
  if (limited) return limited

  try {
    const result = await getProfile(request)
    if (result.response !== null) return result.response
    if (!result.profile) return errorResponse('Unable to load account profile.', 500, result.requestId)
    return NextResponse.json(result.profile, { headers: { 'X-Request-Id': result.requestId } })
  } catch (error: unknown) {
    const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
    errorLogger.logServerError(error, { endpoint: '/api/me', method: 'GET', statusCode: 500 })
    if (error instanceof AuthConfigurationError) {
      return errorResponse('Authentication is not configured on this deployment.', 503, requestId)
    }
    return errorResponse('Unable to load account profile.', 500, requestId)
  }
}

export async function PUT(request: NextRequest) {
  const limited = await rateLimit(request, 'api:me:update', 20, 60_000)
  if (limited) return limited

  let result: Awaited<ReturnType<typeof getProfile>>
  try {
    result = await getProfile(request)
  } catch (error: unknown) {
    const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
    errorLogger.logServerError(error, { endpoint: '/api/me', method: 'PUT', statusCode: 500 })
    if (error instanceof AuthConfigurationError) {
      return errorResponse('Authentication is not configured on this deployment.', 503, requestId)
    }
    return errorResponse('Unable to load account profile.', 500, requestId)
  }
  if (result.response !== null) return result.response
  if (!result.profile) return errorResponse('Unable to load account profile.', 500, result.requestId)

  const profileId = result.profile.id
  const requestId = result.requestId
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return errorResponse('Invalid JSON body', 400, requestId)
  }

  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return errorResponse('Invalid profile fields', 400, requestId)
  if (Object.keys(parsed.data).length === 0) {
    return errorResponse('At least one profile field is required', 400, requestId)
  }

  try {
    const profile = await withUserContext(profileId, async (client) => {
      const updated = await client.query<ProfileRow>(
        `UPDATE public.users
         SET display_name = COALESCE($2, display_name),
             avatar_url = CASE WHEN $3 THEN $4 ELSE avatar_url END,
             bio = CASE WHEN $5 THEN $6 ELSE bio END,
             country_code = CASE WHEN $7 THEN $8 ELSE country_code END,
             language = COALESCE($9, language),
             is_volunteer = COALESCE($10, is_volunteer),
             updated_at = now()
         WHERE id = $1
         RETURNING id, email, display_name, avatar_url, bio, country_code, language,
                   is_volunteer, is_verified, role, created_at, updated_at`,
        [
          profileId,
          parsed.data.display_name ?? null,
          Object.hasOwn(parsed.data, 'avatar_url'),
          parsed.data.avatar_url ?? null,
          Object.hasOwn(parsed.data, 'bio'),
          parsed.data.bio ?? null,
          Object.hasOwn(parsed.data, 'country_code'),
          parsed.data.country_code ?? null,
          parsed.data.language ?? null,
          parsed.data.is_volunteer ?? null,
        ]
      )
      return updated.rows[0]
    })

    if (!profile) return errorResponse('Unable to update account profile.', 500, requestId)
    return NextResponse.json(profile, { headers: { 'X-Request-Id': requestId } })
  } catch (error: unknown) {
    errorLogger.logServerError(error, { endpoint: '/api/me', method: 'PUT', statusCode: 500 })
    return errorResponse('Unable to update account profile.', 500, requestId)
  }
}
