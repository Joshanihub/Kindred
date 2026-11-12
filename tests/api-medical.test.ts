import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  getCurrentApplicationUser,
  addMedicalHistory,
  createMedicalRecord,
  deleteMedicalResource,
  getMedicalHistory,
  getMedicalRecord,
  grantMedicalAccess,
  updateMedicalGrant,
  updateMedicalHistory,
  updateMedicalRecord,
  completeIdempotency,
  releaseIdempotency,
  reserveIdempotency,
  rateLimit,
} = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  addMedicalHistory: vi.fn(),
  createMedicalRecord: vi.fn(),
  deleteMedicalResource: vi.fn(),
  getMedicalHistory: vi.fn(),
  getMedicalRecord: vi.fn(),
  grantMedicalAccess: vi.fn(),
  updateMedicalGrant: vi.fn(),
  updateMedicalHistory: vi.fn(),
  updateMedicalRecord: vi.fn(),
  completeIdempotency: vi.fn(),
  releaseIdempotency: vi.fn(),
  reserveIdempotency: vi.fn(),
  rateLimit: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser }))
vi.mock('@/lib/db/medical', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db/medical')>()
  return {
    ...actual,
    addMedicalHistory,
    createMedicalRecord,
    deleteMedicalResource,
    getMedicalHistory,
    getMedicalRecord,
    grantMedicalAccess,
    updateMedicalGrant,
    updateMedicalHistory,
    updateMedicalRecord,
  }
})
vi.mock('@/lib/db/idempotency', () => ({
  completeIdempotency,
  releaseIdempotency,
  reserveIdempotency,
}))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit }
})
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: vi.fn() } }))

import { decryptJsonPayload, encryptJsonPayload } from '@/lib/server-encryption'
import { DELETE, GET, POST } from '@/app/api/medical/route'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const recordId = '550e8400-e29b-41d4-a716-446655440001'

describe('medical API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'user' })
    reserveIdempotency.mockResolvedValue({ kind: 'new' })
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('requires an authenticated user and validates the read query', async () => {
    getCurrentApplicationUser.mockResolvedValueOnce(null)
    const unauthenticated = await GET(new NextRequest('http://localhost/api/medical?endpoint=records'))
    expect(unauthenticated.status).toBe(401)

    const invalid = await GET(new NextRequest('http://localhost/api/medical?endpoint=not-medical'))
    expect(invalid.status).toBe(400)
    expect(getMedicalRecord).not.toHaveBeenCalled()
  })

  it('returns only the authenticated user medical record', async () => {
    getMedicalRecord.mockResolvedValue({ id: recordId, record_encrypted: true, decrypted: { blood_type: 'O+' } })

    const response = await GET(new NextRequest('http://localhost/api/medical?endpoint=records'))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ records: { id: recordId, decrypted: { blood_type: 'O+' } } })
    expect(getMedicalRecord).toHaveBeenCalledWith(userId, undefined)
  })

  it('allows a provider to request a specific record through the grant-checked repository path', async () => {
    getMedicalRecord.mockResolvedValue({ id: recordId, record_encrypted: true, decrypted: { blood_type: 'O+' } })

    const response = await GET(new NextRequest(
      `http://localhost/api/medical?endpoint=records&record_id=${recordId}`,
    ))

    expect(response.status).toBe(200)
    expect(getMedicalRecord).toHaveBeenCalledWith(userId, recordId)
  })

  it('returns the same not-found response when a specific record is not accessible', async () => {
    getMedicalRecord.mockResolvedValue(null)

    const response = await GET(new NextRequest(
      `http://localhost/api/medical?endpoint=records&record_id=${recordId}`,
    ))

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ code: 'MEDICAL_RECORD_NOT_FOUND' })
  })

  it('requires idempotency keys and persists encrypted replay responses', async () => {
    const payload = { action: 'create_record', blood_type: 'O+' }
    const invalid = await POST(new NextRequest('http://localhost/api/medical', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }))
    expect(invalid.status).toBe(400)
    expect(reserveIdempotency).not.toHaveBeenCalled()

    createMedicalRecord.mockResolvedValue({ id: recordId, decrypted: { blood_type: 'O+' } })
    const response = await POST(new NextRequest('http://localhost/api/medical', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'medical-create-1' },
      body: JSON.stringify(payload),
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ record: { decrypted: { blood_type: 'O+' } } })
    expect(reserveIdempotency).toHaveBeenCalledWith(userId, 'medical:POST', 'medical-create-1', expect.any(String))
    const storedResponse = completeIdempotency.mock.calls[0]?.[4] as { encryptedPayload: string }
    expect(storedResponse.encryptedPayload).not.toContain('{"blood_type":"O+"}')
    expect(decryptJsonPayload(storedResponse.encryptedPayload)).toMatchObject({
      status: 201,
      body: { record: { decrypted: { blood_type: 'O+' } } },
    })
  })

  it('replays the encrypted cached response without repeating the mutation', async () => {
    const cachedResponse = encryptJsonPayload({
      status: 201,
      body: { record: { id: recordId, decrypted: { blood_type: 'O+' } } },
    })
    reserveIdempotency.mockResolvedValue({
      kind: 'replay',
      status: 201,
      body: { encryptedPayload: cachedResponse.encryptedPayload },
    })

    const response = await POST(new NextRequest('http://localhost/api/medical', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'medical-create-1' },
      body: JSON.stringify({ action: 'create_record', blood_type: 'O+' }),
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ record: { decrypted: { blood_type: 'O+' } } })
    expect(createMedicalRecord).not.toHaveBeenCalled()
  })

  it('returns an encryption-unavailable response and permits a retry after key configuration', async () => {
    vi.stubEnv('MEDICAL_RECORDS_ENCRYPTION_KEY', '')
    const request = () => new NextRequest(
      `http://localhost/api/medical?type=record&id=${recordId}`,
      {
        method: 'DELETE',
        headers: { 'idempotency-key': 'medical-delete-1' },
      },
    )

    const unavailable = await DELETE(request())

    expect(unavailable.status).toBe(503)
    expect(await unavailable.json()).toMatchObject({
      code: 'ENCRYPTION_UNAVAILABLE',
      statusCode: 503,
    })
    expect(reserveIdempotency).not.toHaveBeenCalled()
    expect(deleteMedicalResource).not.toHaveBeenCalled()

    vi.stubEnv('MEDICAL_RECORDS_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'))
    deleteMedicalResource.mockResolvedValueOnce(true)

    const retried = await DELETE(request())

    expect(retried.status).toBe(200)
    expect(deleteMedicalResource).toHaveBeenCalledWith(userId, 'record', recordId)
  })
})
