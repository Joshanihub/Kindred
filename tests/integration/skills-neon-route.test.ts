import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
  apiRequest: vi.fn(),
  apiResponse: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))
vi.mock('@/lib/neon', () => ({ withUserContext: mocks.withUserContext }))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})
vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))
vi.mock('@/lib/logger', () => ({
  logger: { apiRequest: mocks.apiRequest, apiResponse: mocks.apiResponse },
}))

import { GET, PATCH, POST } from '@/app/api/skills/route'

const userId = '550e8400-e29b-41d4-a716-446655440000'

describe('skills API Neon migration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue({
      id: userId,
      email: 'skills-user@example.invalid',
      role: 'user',
    })
    mocks.rateLimit.mockResolvedValue(null)
    mocks.query.mockResolvedValue({ rows: [], rowCount: 0 })
    mocks.withUserContext.mockImplementation(
      async (_userId: string | null, operation: (client: { query: typeof mocks.query }) => Promise<unknown>) =>
        operation({ query: mocks.query }),
    )
  })

  it('serves published classes using an explicit projection', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: 'class-id', skill_name: 'First aid' }] })
    const response = await GET(
      new NextRequest('http://localhost/api/skills?endpoint=classes&category=medical'),
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ classes: [{ id: 'class-id', skill_name: 'First aid' }] })
    expect(mocks.query.mock.calls[0][0]).toContain('FROM public.skill_classes')
    expect(mocks.query.mock.calls[0][0]).not.toContain('SELECT *')
  })

  it('logs the response with the request ID and authenticated user', async () => {
    const response = await GET(
      new NextRequest('http://localhost/api/skills?endpoint=classes', {
        headers: { 'x-request-id': 'skills-request-check' },
      }),
    )

    expect(response.headers.get('X-Request-Id')).toBe('skills-request-check')
    expect(mocks.apiRequest).toHaveBeenCalledWith(expect.objectContaining({
      requestId: 'skills-request-check',
      endpoint: '/api/skills',
      method: 'GET',
      rlsEnforced: true,
    }))
    expect(mocks.apiResponse).toHaveBeenCalledWith(expect.objectContaining({
      requestId: 'skills-request-check',
      userId,
      statusCode: 200,
    }))
  })

  it('requires authentication before reading personal enrollments', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(null)
    const response = await GET(
      new NextRequest('http://localhost/api/skills?endpoint=enrollments'),
    )

    expect(response.status).toBe(401)
    expect(mocks.query).not.toHaveBeenCalled()
  })

  it('does not enroll an unauthenticated caller', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(null)
    const response = await POST(new NextRequest('http://localhost/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'enroll',
        class_id: '550e8400-e29b-41d4-a716-446655440001',
      }),
    }))

    expect(response.status).toBe(401)
    expect(mocks.query).not.toHaveBeenCalled()
  })

  it('checks class capacity before inserting an enrollment', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{ status: 'published', max_participants: 1 }] })
      .mockResolvedValueOnce({ rows: [{ enrolled: 1 }] })
    const response = await POST(new NextRequest('http://localhost/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'enroll',
        class_id: '550e8400-e29b-41d4-a716-446655440001',
      }),
    }))

    expect(response.status).toBe(409)
    expect(mocks.query).toHaveBeenCalledTimes(2)
    expect(mocks.query.mock.calls[0][0]).toContain('FOR UPDATE')
    expect(mocks.query.mock.calls[1][0]).toContain("completion_status <> 'dropped'")
  })

  it('scopes class updates to the authenticated instructor', async () => {
    const response = await PATCH(new NextRequest('http://localhost/api/skills', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        class_id: '550e8400-e29b-41d4-a716-446655440001',
        description: 'Updated description',
      }),
    }))

    expect(response.status).toBe(404)
    expect(mocks.query.mock.calls[0][0]).toContain('instructor_id = $2')
    expect(mocks.query.mock.calls[0][1]).toEqual([
      '550e8400-e29b-41d4-a716-446655440001',
      userId,
      'Updated description',
      null,
    ])
  })
})
