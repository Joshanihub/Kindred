import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { AuthConfigurationError, getAuth } from '@/lib/auth/server'
import { getApplicationUserId } from '@/lib/auth/user-id'
import { errorLogger } from '@/lib/error-logger'
import { withUserContext } from '@/lib/neon'
import { parseJson, rateLimit } from '@/lib/api-security'

const updateProfileSchema = z.object({
  display_name: z.string().trim().min(2).max(100).optional(),
  displayName: z.string().trim().min(2).max(50).optional(),
  phone_number: z.string().trim().max(30).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  location: z.string().trim().max(180).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  languages: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  language: z.string().trim().min(2).max(5).optional(),
  emergency_contact_name: z.string().trim().max(100).nullable().optional(),
  emergency_contact_phone: z.string().trim().max(30).nullable().optional(),
}).strict().superRefine((profile, context) => {
  if (profile.display_name !== undefined && profile.displayName !== undefined) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Provide only one display name field.',
      path: ['displayName'],
    })
  }
})

type ProfileRow = {
  id: string
  email: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  country_code: string | null
  language: string
  phone_number: string | null
  location: string | null
  skills: string[]
  languages: string[]
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  is_volunteer: boolean
  is_verified: boolean
  role: 'user' | 'moderator' | 'admin'
  created_at: string
  updated_at: string
}

type AuthenticatedUser = {
  id: string
  email: string
  name: string | null
}

function requestIdFor(request: NextRequest): string {
  return request.headers.get('x-request-id') ?? crypto.randomUUID()
}

function errorResponse(
  message: string,
  status: number,
  requestId: string,
  code = status === 401 ? 'UNAUTHORIZED' : 'REQUEST_FAILED'
) {
  return NextResponse.json(
    { error: message, code, statusCode: status, requestId },
    { status, headers: { 'X-Request-Id': requestId } }
  )
}

async function getAuthenticatedUser(request: NextRequest, requestId: string): Promise<
  { user: AuthenticatedUser; response: null } |
  { user: null; response: NextResponse }
> {
  const session = await getAuth().api.getSession({ headers: request.headers })
  const authUser = session?.user

  if (!authUser?.id || !authUser.email) {
    return {
      user: null,
      response: errorResponse('Unauthorized', 401, requestId),
    }
  }

  return {
    user: {
      id: authUser.id,
      email: authUser.email,
      name: authUser.name || null,
    },
    response: null,
  }
}

async function loadProfile(user: AuthenticatedUser): Promise<ProfileRow | undefined> {
  const appUserId = getApplicationUserId(user.id)
  const result = await withUserContext(appUserId, (client) => client.query<ProfileRow>(
    `INSERT INTO public.users (id, auth_user_id, email, display_name)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (auth_user_id) DO UPDATE
     SET email = EXCLUDED.email,
         display_name = COALESCE(public.users.display_name, EXCLUDED.display_name),
         updated_at = now()
     RETURNING id, email, display_name, avatar_url, bio, country_code, language,
               phone_number, location, skills, languages, emergency_contact_name,
               emergency_contact_phone, is_volunteer, is_verified, role,
               created_at, updated_at`,
    [appUserId, user.id, user.email, user.name]
  ))

  return result.rows[0]
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'profile:read', 60, 60_000)
  if (limited) return limited

  const requestId = requestIdFor(request)
  try {
    const auth = await getAuthenticatedUser(request, requestId)
    if (auth.response) return auth.response

    const profile = await loadProfile(auth.user)
    if (!profile) {
      return errorResponse('Failed to fetch profile.', 500, requestId)
    }

    return NextResponse.json(
      { profile },
      { headers: { 'X-Request-Id': requestId } }
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, {
      endpoint: '/api/profile',
      method: 'GET',
      requestId,
    })
    if (error instanceof AuthConfigurationError) {
      return errorResponse(
        'Authentication is not configured on this deployment.',
        503,
        requestId,
        'AUTH_CONFIGURATION_MISSING'
      )
    }
    return errorResponse('Failed to fetch profile.', 500, requestId)
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'profile:patch', 20, 60_000)
  if (limited) return limited

  const requestId = requestIdFor(request)
  try {
    const auth = await getAuthenticatedUser(request, requestId)
    if (auth.response) return auth.response

    const parsed = await parseJson(request, updateProfileSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const input = parsed.data
    if (Object.keys(input).length === 0) {
      return errorResponse('At least one profile field is required.', 400, requestId)
    }

    const phoneNumber = input.phone_number == null
      ? input.phone_number
      : input.phone_number.replace(/[^\d+]/g, '')
    if (phoneNumber != null && !/^\+[1-9]\d{6,14}$/.test(phoneNumber)) {
      return errorResponse('Phone number must be in E.164 format.', 400, requestId, 'INVALID_PHONE_NUMBER')
    }

    const profile = await loadProfile(auth.user)
    if (!profile) {
      return errorResponse('Failed to update profile.', 500, requestId)
    }

    const displayName = input.display_name ?? input.displayName
    const hasDisplayName = Object.hasOwn(input, 'display_name') || Object.hasOwn(input, 'displayName')
    const hasBio = Object.hasOwn(input, 'bio')
    const hasLocation = Object.hasOwn(input, 'location')
    const hasLanguage = Object.hasOwn(input, 'language')
    const hasAvatarUrl = Object.hasOwn(input, 'avatar_url')
    const hasPhoneNumber = Object.hasOwn(input, 'phone_number')
    const hasSkills = Object.hasOwn(input, 'skills')
    const hasLanguages = Object.hasOwn(input, 'languages')
    const hasEmergencyContactName = Object.hasOwn(input, 'emergency_contact_name')
    const hasEmergencyContactPhone = Object.hasOwn(input, 'emergency_contact_phone')
    const appUserId = getApplicationUserId(auth.user.id)
    const result = await withUserContext(appUserId, (client) => client.query<ProfileRow>(
      `UPDATE public.users
       SET display_name = CASE WHEN $2 THEN $3 ELSE display_name END,
           bio = CASE WHEN $4 THEN $5 ELSE bio END,
           location = CASE WHEN $6 THEN $7 ELSE location END,
           language = CASE WHEN $8 THEN $9 ELSE language END,
           avatar_url = CASE WHEN $10 THEN $11 ELSE avatar_url END,
           phone_number = CASE WHEN $12 THEN $13 ELSE phone_number END,
           skills = CASE WHEN $14 THEN $15 ELSE skills END,
           languages = CASE WHEN $16 THEN $17 ELSE languages END,
           emergency_contact_name = CASE WHEN $18 THEN $19 ELSE emergency_contact_name END,
           emergency_contact_phone = CASE WHEN $20 THEN $21 ELSE emergency_contact_phone END,
           updated_at = now()
       WHERE id = $1
       RETURNING id, email, display_name, avatar_url, bio, country_code, language,
                 phone_number, location, skills, languages, emergency_contact_name,
                 emergency_contact_phone, is_volunteer, is_verified, role,
                 created_at, updated_at`,
      [
        profile.id,
        hasDisplayName,
        displayName ?? null,
        hasBio,
        input.bio ?? null,
        hasLocation,
        input.location ?? null,
        hasLanguage,
        input.language ?? null,
        hasAvatarUrl,
        input.avatar_url ?? null,
        hasPhoneNumber,
          phoneNumber ?? null,
        hasSkills,
        input.skills ?? [],
        hasLanguages,
        input.languages ?? [],
        hasEmergencyContactName,
        input.emergency_contact_name ?? null,
        hasEmergencyContactPhone,
        input.emergency_contact_phone ?? null,
      ]
    ))

    const updatedProfile = result.rows[0]
    if (!updatedProfile) {
      return errorResponse('Failed to update profile.', 500, requestId)
    }

    return NextResponse.json(
      { profile: updatedProfile },
      { headers: { 'X-Request-Id': requestId } }
    )
  } catch (error: unknown) {
    errorLogger.logServerError(error, {
      endpoint: '/api/profile',
      method: 'PATCH',
      requestId,
    })
    if (error instanceof AuthConfigurationError) {
      return errorResponse(
        'Authentication is not configured on this deployment.',
        503,
        requestId,
        'AUTH_CONFIGURATION_MISSING'
      )
    }
    return errorResponse('Failed to update profile.', 500, requestId)
  }
}
