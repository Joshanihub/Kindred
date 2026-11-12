import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { completeIdempotency, releaseIdempotency, reserveIdempotency } from '@/lib/db/idempotency'
import {
  addMedicalHistory,
  createMedicalRecord,
  deleteMedicalResource,
  getMedicalHistory,
  getMedicalRecord,
  grantMedicalAccess,
  medicalActionSchema,
  medicalDeleteSchema,
  medicalQuerySchema,
  medicalUpdateSchema,
  updateMedicalGrant,
  updateMedicalHistory,
  updateMedicalRecord,
} from '@/lib/db/medical'
import { errorLogger } from '@/lib/error-logger'
import { hashJsonPayload, encryptJsonPayload, decryptJsonPayload } from '@/lib/server-encryption'
import { parseJson, rateLimit } from '@/lib/api-security'

const idempotencyKeyPattern = /^[A-Za-z0-9._:-]{8,128}$/
const encryptedResponseSchema = z.object({
  status: z.number().int().min(200).max(599),
  body: z.record(z.string(), z.unknown()),
}).strict()
const encryptedResponseEnvelopeSchema = z.object({
  encryptedPayload: z.string().min(1),
}).strict()

type MedicalResponse = {
  status: number
  body: Record<string, unknown>
}

function logRequest(
  request: NextRequest,
  action: string,
  status: number,
  startedAt: number,
  userId: string | null,
  requestId: string,
): void {
  console.info(JSON.stringify({
    timestamp: new Date().toISOString(),
    userId,
    endpoint: request.nextUrl.pathname,
    action,
    status,
    executionTimeMs: Date.now() - startedAt,
    requestId,
  }))
}

function errorResponse(
  message: string,
  code: string,
  status: number,
  requestId: string,
) {
  return NextResponse.json(
    { error: message, code, statusCode: status, requestId },
    { status, headers: { 'x-request-id': requestId } },
  )
}

function getIdempotencyKey(request: NextRequest): string | null {
  const key = request.headers.get('idempotency-key')
  return key && idempotencyKeyPattern.test(key) ? key : null
}

async function idempotentResponse(
  request: NextRequest,
  userId: string,
  endpoint: string,
  requestId: string,
  requestPayload: unknown,
  operation: (requestId: string) => Promise<MedicalResponse>,
): Promise<NextResponse> {
  const key = getIdempotencyKey(request)
  if (!key) {
    return errorResponse(
      'A valid Idempotency-Key header is required.',
      'INVALID_IDEMPOTENCY_KEY',
      400,
      requestId,
    )
  }

  const requestHash = hashJsonPayload(requestPayload)
  const reservation = await reserveIdempotency(userId, endpoint, key, requestHash)
  if (reservation.kind === 'mismatch') {
    return errorResponse('The idempotency key was already used for a different request.', 'IDEMPOTENCY_MISMATCH', 409, requestId)
  }
  if (reservation.kind === 'pending') {
    return errorResponse('This request is already being processed.', 'REQUEST_IN_PROGRESS', 409, requestId)
  }
  if (reservation.kind === 'replay') {
    const envelope = encryptedResponseEnvelopeSchema.parse(reservation.body)
    const cached = encryptedResponseSchema.parse(decryptJsonPayload(envelope.encryptedPayload))
    return NextResponse.json(cached.body, {
      status: cached.status,
      headers: { 'x-request-id': requestId },
    })
  }

  try {
    const response = await operation(requestId)
    const encryptedResponse = encryptJsonPayload(response)
    await completeIdempotency(userId, endpoint, key, response.status, {
      encryptedPayload: encryptedResponse.encryptedPayload,
    })
    return NextResponse.json(response.body, {
      status: response.status,
      headers: { 'x-request-id': requestId },
    })
  } catch (error) {
    await releaseIdempotency(userId, endpoint, key)
    throw error
  }
}

async function getAuthenticatedUser() {
  try {
    return { user: await getCurrentApplicationUser(), unavailable: false }
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: '/api/medical', context: 'medical-authentication' })
    return { user: null, unavailable: true }
  }
}

function isEncryptionConfigurationError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('MEDICAL_RECORDS_ENCRYPTION_KEY')
}

export async function GET(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = randomUUID()
  const finish = (response: NextResponse, userId: string | null = null) => {
    logRequest(request, 'GET', response.status, startedAt, userId, requestId)
    return response
  }
  const limited = await rateLimit(request, 'medical:get', 30)
  if (limited) return finish(limited)

  const authentication = await getAuthenticatedUser()
  if (!authentication.user) {
    return finish(errorResponse(
      authentication.unavailable ? 'Authentication is temporarily unavailable.' : 'Authentication required.',
      authentication.unavailable ? 'AUTHENTICATION_UNAVAILABLE' : 'UNAUTHORIZED',
      authentication.unavailable ? 503 : 401,
      requestId,
    ))
  }
  const user = authentication.user

  const parsedQuery = medicalQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsedQuery.success) {
    return finish(errorResponse('Invalid medical data query.', 'INVALID_QUERY', 400, requestId), user.id)
  }

  try {
    if (parsedQuery.data.endpoint === 'records') {
      const record = await getMedicalRecord(user.id, parsedQuery.data.record_id)
      if (parsedQuery.data.record_id && !record) {
        return finish(errorResponse('Medical record not found.', 'MEDICAL_RECORD_NOT_FOUND', 404, requestId), user.id)
      }
      return finish(NextResponse.json({ records: record }, { headers: { 'x-request-id': requestId } }), user.id)
    }

    const recordId = parsedQuery.data.record_id
    if (!recordId) {
      return finish(errorResponse('A medical record is required.', 'INVALID_QUERY', 400, requestId), user.id)
    }
    const history = await getMedicalHistory(user.id, recordId)
    if (!history) {
      return finish(errorResponse('Medical record not found.', 'MEDICAL_RECORD_NOT_FOUND', 404, requestId), user.id)
    }
    return finish(NextResponse.json({ history }, { headers: { 'x-request-id': requestId } }), user.id)
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: '/api/medical',
      context: 'medical-get',
      userId: user.id,
      requestId,
    })
    const status = isEncryptionConfigurationError(error) ? 503 : 500
    return finish(errorResponse(
      status === 503 ? 'Medical data encryption is not configured.' : 'Unable to load medical data.',
      status === 503 ? 'ENCRYPTION_UNAVAILABLE' : 'MEDICAL_READ_FAILED',
      status,
      requestId,
    ), user.id)
  }
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = randomUUID()
  const finish = (response: NextResponse, userId: string | null = null) => {
    logRequest(request, 'POST', response.status, startedAt, userId, requestId)
    return response
  }
  const limited = await rateLimit(request, 'medical:post', 20)
  if (limited) return finish(limited)

  const authentication = await getAuthenticatedUser()
  if (!authentication.user) {
    return finish(errorResponse(
      authentication.unavailable ? 'Authentication is temporarily unavailable.' : 'Authentication required.',
      authentication.unavailable ? 'AUTHENTICATION_UNAVAILABLE' : 'UNAUTHORIZED',
      authentication.unavailable ? 503 : 401,
      requestId,
    ))
  }
  const user = authentication.user

  const parsed = await parseJson(request, medicalActionSchema)
  if (parsed.error || !parsed.data) {
    const status = parsed.error?.status ?? 400
    return finish(errorResponse(
      status === 403 ? 'Request origin verification failed.' : 'Invalid request body.',
      status === 403 ? 'CSRF_REJECTED' : 'INVALID_BODY',
      status,
      requestId,
    ), user.id)
  }

  const payload = parsed.data
  return idempotentResponse(request, user.id, 'medical:POST', requestId, payload, async (id) => {
    if (payload.action === 'create_record') {
      const recordPayload = {
        blood_type: payload.blood_type,
        allergies: payload.allergies,
        chronic_conditions: payload.chronic_conditions,
        medications: payload.medications,
        emergency_contacts: payload.emergency_contacts,
      }
      const record = await createMedicalRecord(user.id, recordPayload)
      return record
        ? { status: 201, body: { record } }
        : { status: 409, body: { error: 'A medical record already exists.', code: 'MEDICAL_RECORD_EXISTS', statusCode: 409, requestId: id } }
    }
    if (payload.action === 'add_history') {
      const historyPayload = {
        record_id: payload.record_id,
        event_type: payload.event_type,
        event_date: payload.event_date,
        description: payload.description,
        provider_name: payload.provider_name,
        provider_location: payload.provider_location,
        documents: payload.documents,
      }
      const event = await addMedicalHistory(user.id, historyPayload)
      return event
        ? { status: 201, body: { event } }
        : { status: 404, body: { error: 'Medical record not found.', code: 'MEDICAL_RECORD_NOT_FOUND', statusCode: 404, requestId: id } }
    }

    if (payload.expires_at && Date.parse(payload.expires_at) <= Date.now()) {
      return { status: 400, body: { error: 'Access expiration must be in the future.', code: 'INVALID_EXPIRATION', statusCode: 400, requestId: id } }
    }
    const grant = await grantMedicalAccess(user.id, payload)
    return grant
      ? { status: 201, body: { grant } }
      : { status: 404, body: { error: 'Medical record or provider not found.', code: 'MEDICAL_GRANT_TARGET_NOT_FOUND', statusCode: 404, requestId: id } }
  }).catch((error: unknown) => {
    errorLogger.logServerError(error, { endpoint: '/api/medical', context: 'medical-post', userId: user.id, requestId })
    const status = isEncryptionConfigurationError(error) ? 503 : 500
    return errorResponse(
      status === 503 ? 'Medical data encryption is not configured.' : 'Unable to save medical data.',
      status === 503 ? 'ENCRYPTION_UNAVAILABLE' : 'MEDICAL_WRITE_FAILED',
      status,
      requestId,
    )
  }).then((response) => finish(response, user.id))
}

export async function PATCH(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = randomUUID()
  const finish = (response: NextResponse, userId: string | null = null) => {
    logRequest(request, 'PATCH', response.status, startedAt, userId, requestId)
    return response
  }
  const limited = await rateLimit(request, 'medical:patch', 20)
  if (limited) return finish(limited)

  const authentication = await getAuthenticatedUser()
  if (!authentication.user) {
    return finish(errorResponse(
      authentication.unavailable ? 'Authentication is temporarily unavailable.' : 'Authentication required.',
      authentication.unavailable ? 'AUTHENTICATION_UNAVAILABLE' : 'UNAUTHORIZED',
      authentication.unavailable ? 503 : 401,
      requestId,
    ))
  }
  const user = authentication.user

  const parsed = await parseJson(request, medicalUpdateSchema)
  if (parsed.error || !parsed.data) {
    const status = parsed.error?.status ?? 400
    return finish(errorResponse(
      status === 403 ? 'Request origin verification failed.' : 'Invalid request body.',
      status === 403 ? 'CSRF_REJECTED' : 'INVALID_BODY',
      status,
      requestId,
    ), user.id)
  }
  const patch = parsed.data
  return idempotentResponse(request, user.id, 'medical:PATCH', requestId, patch, async (id) => {
    if (patch.record_id) {
      const record = await updateMedicalRecord(user.id, patch.record_id, {
        blood_type: patch.blood_type,
        allergies: patch.allergies,
        chronic_conditions: patch.chronic_conditions,
        medications: patch.medications,
        emergency_contacts: patch.emergency_contacts,
      })
      return record
        ? { status: 200, body: { record } }
        : { status: 404, body: { error: 'Medical record not found.', code: 'MEDICAL_RECORD_NOT_FOUND', statusCode: 404, requestId: id } }
    }
    if (patch.event_id) {
      const event = await updateMedicalHistory(user.id, patch.event_id, {
        event_type: patch.event_type,
        event_date: patch.event_date,
        description: patch.description,
        provider_name: patch.provider_name,
        provider_location: patch.provider_location,
        documents: patch.documents,
      })
      return event
        ? { status: 200, body: { event } }
        : { status: 404, body: { error: 'Medical history event not found.', code: 'MEDICAL_HISTORY_NOT_FOUND', statusCode: 404, requestId: id } }
    }
    if (patch.grant_id) {
      const grant = await updateMedicalGrant(user.id, patch.grant_id, {
        access_level: patch.access_level,
        expires_at: patch.expires_at,
      })
      return grant
        ? { status: 200, body: { grant } }
        : { status: 404, body: { error: 'Medical access grant not found.', code: 'MEDICAL_GRANT_NOT_FOUND', statusCode: 404, requestId: id } }
    }
    return { status: 400, body: { error: 'A medical resource is required.', code: 'INVALID_MEDICAL_RESOURCE', statusCode: 400, requestId: id } }
  }).catch((error: unknown) => {
    errorLogger.logServerError(error, { endpoint: '/api/medical', context: 'medical-patch', userId: user.id, requestId })
    const status = isEncryptionConfigurationError(error) ? 503 : 500
    return errorResponse(
      status === 503 ? 'Medical data encryption is not configured.' : 'Unable to update medical data.',
      status === 503 ? 'ENCRYPTION_UNAVAILABLE' : 'MEDICAL_UPDATE_FAILED',
      status,
      requestId,
    )
  }).then((response) => finish(response, user.id))
}

export async function DELETE(request: NextRequest) {
  const startedAt = Date.now()
  const requestId = randomUUID()
  const finish = (response: NextResponse, userId: string | null = null) => {
    logRequest(request, 'DELETE', response.status, startedAt, userId, requestId)
    return response
  }
  const limited = await rateLimit(request, 'medical:delete', 10)
  if (limited) return finish(limited)

  const authentication = await getAuthenticatedUser()
  if (!authentication.user) {
    return finish(errorResponse(
      authentication.unavailable ? 'Authentication is temporarily unavailable.' : 'Authentication required.',
      authentication.unavailable ? 'AUTHENTICATION_UNAVAILABLE' : 'UNAUTHORIZED',
      authentication.unavailable ? 503 : 401,
      requestId,
    ))
  }
  const user = authentication.user

  const parsed = medicalDeleteSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) return finish(errorResponse('Invalid medical resource identifier.', 'INVALID_QUERY', 400, requestId), user.id)

  return idempotentResponse(request, user.id, 'medical:DELETE', requestId, parsed.data, async (id) => {
    const deleted = await deleteMedicalResource(user.id, parsed.data.type, parsed.data.id)
    return deleted
      ? { status: 200, body: { success: true } }
      : { status: 404, body: { error: 'Medical resource not found.', code: 'MEDICAL_RESOURCE_NOT_FOUND', statusCode: 404, requestId: id } }
  }).catch((error: unknown) => {
    errorLogger.logServerError(error, { endpoint: '/api/medical', context: 'medical-delete', userId: user.id, requestId })
    const status = isEncryptionConfigurationError(error) ? 503 : 500
    return errorResponse(
      status === 503 ? 'Medical data encryption is not configured.' : 'Unable to delete medical data.',
      status === 503 ? 'ENCRYPTION_UNAVAILABLE' : 'MEDICAL_DELETE_FAILED',
      status,
      requestId,
    )
  }).then((response) => finish(response, user.id))
}
