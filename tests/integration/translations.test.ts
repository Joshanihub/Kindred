import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
  rateLimit: vi.fn(),
  decryptJsonPayload: vi.fn(),
  encryptJsonPayload: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))
vi.mock('@/lib/neon', () => ({ withUserContext: mocks.withUserContext }))
vi.mock('@/lib/server-encryption', () => ({
  decryptJsonPayload: mocks.decryptJsonPayload,
  encryptJsonPayload: mocks.encryptJsonPayload,
}))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})
vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, POST } from '@/app/api/translations/route'

const requester = '550e8400-e29b-41d4-a716-446655440000'

describe('translations API privacy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue({
      id: requester,
      email: 'requester@example.com',
      role: 'user',
    })
    mocks.rateLimit.mockResolvedValue(null)
    mocks.withUserContext.mockImplementation(
      async (_userId: string, operation: (client: { query: typeof mocks.query }) => Promise<unknown>) =>
        operation({ query: mocks.query }),
    )
    mocks.query.mockResolvedValue({ rows: [], rowCount: 0 })
    mocks.encryptJsonPayload.mockReturnValue({
      encryptedPayload: 'encrypted',
      hash: 'a'.repeat(64),
      keyId: 'sensitive-v1',
    })
    mocks.decryptJsonPayload.mockReturnValue({
      document_url: null,
      document_content: 'private source',
    })
  })

  it('rejects anonymous queue requests without querying private data', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(null)

    const response = await GET(
      new NextRequest('http://localhost/api/translations?endpoint=requests'),
    )

    expect(response.status).toBe(401)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })

  it('requires verified translator access to the request queue', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ eligible: false }] })

    const response = await GET(
      new NextRequest('http://localhost/api/translations?endpoint=requests'),
    )

    expect(response.status).toBe(403)
    expect(mocks.query).toHaveBeenCalledOnce()
  })

  it('returns only projected metadata to eligible queue users', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ eligible: true }] })
      .mockResolvedValueOnce({
        rows: [{
          id: '550e8400-e29b-41d4-a716-446655440001',
          document_type: 'legal',
          source_language: 'ar',
          target_language: 'en',
          is_urgent: true,
          status: 'pending',
          created_at: '2026-01-01T00:00:00Z',
          assigned_to_me: false,
        }],
      })

    const response = await GET(
      new NextRequest('http://localhost/api/translations?endpoint=requests'),
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.requests[0]).not.toHaveProperty('document_payload')
    expect(body.requests[0]).not.toHaveProperty('user_id')
    expect(mocks.query.mock.calls[1][0]).not.toContain('SELECT *')
    expect(mocks.query.mock.calls[1][0]).not.toContain('document_payload')
  })

  it('does not return a source document when the user has no authorization', async () => {
    const response = await GET(
      new NextRequest(
        'http://localhost/api/translations?endpoint=document&id=550e8400-e29b-41d4-a716-446655440001',
      ),
    )

    expect(response.status).toBe(404)
    expect(mocks.decryptJsonPayload).not.toHaveBeenCalled()
  })

  it('decrypts a source document only after the database authorization predicate returns it', async () => {
    mocks.query.mockResolvedValueOnce({
      rows: [{ document_payload: 'encrypted', encryption_key_id: 'sensitive-v1' }],
    })

    const response = await GET(
      new NextRequest(
        'http://localhost/api/translations?endpoint=document&id=550e8400-e29b-41d4-a716-446655440001',
      ),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      document: { document_content: 'private source' },
    })
    expect(mocks.decryptJsonPayload).toHaveBeenCalledWith('encrypted')
    expect(mocks.query.mock.calls[0][0]).toContain('assigned_translator_user_id')
  })

  it('refuses completion unless the caller owns the verified assignment', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] })

    const response = await POST(new NextRequest('http://localhost/api/translations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'complete_translation',
        request_id: '550e8400-e29b-41d4-a716-446655440001',
        translated_content: 'private translation',
      }),
    }))

    expect(response.status).toBe(409)
    expect(mocks.query).toHaveBeenCalledOnce()
    expect(mocks.query.mock.calls[0][0]).toContain('assigned_translator_user_id')
  })
})
