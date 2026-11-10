import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  authGetSession: vi.fn(),
  getApplicationUserId: vi.fn(),
  withUserContext: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({
  getAuth: () => ({ getSession: mocks.authGetSession }),
}))

vi.mock('@/lib/auth/user-id', () => ({
  getApplicationUserId: mocks.getApplicationUserId,
}))

vi.mock('@/lib/neon', () => ({
  withUserContext: mocks.withUserContext,
}))

vi.mock('@/lib/api-security', () => ({
  rateLimit: mocks.rateLimit,
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, PUT } from '@/app/api/me/route'

const authUserId = 'neon-auth-user'
const appUserId = '123e4567-e89b-42d3-a456-426614174000'
const profile = {
  id: appUserId,
  email: 'person@example.test',
  display_name: 'Test Person',
  avatar_url: null,
  bio: null,
  country_code: null,
  language: 'en',
  is_volunteer: false,
  is_verified: false,
  role: 'user',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

describe('Neon profile API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
    mocks.authGetSession.mockResolvedValue({
      data: {
        user: { id: authUserId, email: profile.email, name: profile.display_name },
      },
      error: null,
    })
    mocks.getApplicationUserId.mockReturnValue(appUserId)
    mocks.withUserContext.mockResolvedValue({ rows: [profile] })
  })

  it('rejects unauthenticated profile access without querying the database', async () => {
    mocks.authGetSession.mockResolvedValue({
      data: { user: null },
      error: null,
    })

    const response = await GET(new NextRequest('http://localhost/api/me'))

    expect(response.status).toBe(401)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })

  it('loads the profile using the authenticated user mapping', async () => {
    const response = await GET(new NextRequest('http://localhost/api/me'))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(profile)
    expect(mocks.getApplicationUserId).toHaveBeenCalledWith(authUserId)
    expect(mocks.withUserContext).toHaveBeenCalledWith(appUserId, expect.any(Function))
  })

  it('rejects invalid profile updates after authenticating the owner', async () => {
    const request = new NextRequest('http://localhost/api/me', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    })

    const response = await PUT(request)

    expect(response.status).toBe(400)
    expect(mocks.getApplicationUserId).toHaveBeenCalledWith(authUserId)
    expect(mocks.withUserContext).toHaveBeenCalledTimes(1)
  })

  it('updates only the authenticated profile fields', async () => {
    const updatedProfile = { ...profile, display_name: 'Updated Person' }
    mocks.withUserContext
      .mockResolvedValueOnce({ rows: [profile] })
      .mockResolvedValueOnce(updatedProfile)

    const request = new NextRequest('http://localhost/api/me', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ display_name: updatedProfile.display_name }),
    })

    const response = await PUT(request)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(updatedProfile)
    expect(mocks.withUserContext).toHaveBeenCalledTimes(2)
    expect(mocks.withUserContext).toHaveBeenNthCalledWith(2, appUserId, expect.any(Function))
  })
})
