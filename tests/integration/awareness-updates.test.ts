import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  getAwarenessUpdates: vi.fn(),
  createAwarenessUpdate: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/db/awareness-updates', () => ({
  getAwarenessUpdates: mocks.getAwarenessUpdates,
  createAwarenessUpdate: mocks.createAwarenessUpdate,
}))

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, POST } from '@/app/api/awareness-updates/route'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'moderator@example.test',
  role: 'moderator' as const,
}
const causeId = '22222222-2222-4222-8222-222222222222'
const update = {
  id: '33333333-3333-4333-8333-333333333333',
  cause_id: causeId,
  cause: { id: causeId, name: 'Emergency relief' },
  title: 'Relief update',
  content: 'Verified response update.',
  verified: true,
}

function createRequest(url: string, method: string, body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
  })
}

describe('Awareness Updates API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.getAwarenessUpdates.mockResolvedValue([update])
    mocks.createAwarenessUpdate.mockResolvedValue(update)
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('lists verified updates through the Neon repository with validated filters', async () => {
    const response = await GET(new NextRequest(
      `http://localhost/api/awareness-updates?causeId=${causeId}&featured=true&limit=5`,
    ))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([update])
    expect(mocks.getAwarenessUpdates).toHaveBeenCalledWith({
      causeId,
      featured: true,
      limit: 5,
    })
  })

  it('rejects invalid filters before querying Neon', async () => {
    const response = await GET(new NextRequest(
      'http://localhost/api/awareness-updates?limit=invalid',
    ))

    expect(response.status).toBe(400)
    expect(mocks.getAwarenessUpdates).not.toHaveBeenCalled()
  })

  it('requires moderator or admin authorization to create an update', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValueOnce({
      ...user,
      role: 'user',
    })

    const response = await POST(createRequest(
      'http://localhost/api/awareness-updates',
      'POST',
      { causeId, title: 'Relief update', content: 'Verified response update.' },
    ))

    expect(response.status).toBe(403)
    expect(mocks.createAwarenessUpdate).not.toHaveBeenCalled()
  })

  it('creates an update as the authenticated moderator', async () => {
    const response = await POST(createRequest(
      'http://localhost/api/awareness-updates',
      'POST',
      {
        causeId,
        title: 'Relief update',
        content: 'Verified response update.',
        sourceUrl: 'https://example.test/relief',
      },
    ))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual(update)
    expect(mocks.createAwarenessUpdate).toHaveBeenCalledWith(user.id, {
      causeId,
      title: 'Relief update',
      content: 'Verified response update.',
      summary: null,
      sourceName: null,
      sourceUrl: 'https://example.test/relief',
      impactMetric: null,
    })
  })
})
