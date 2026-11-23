import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { getApplicationUserId } from '@/lib/auth/user-id'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  withUserContext: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/server', () => ({
  getAuth: () => ({ api: { getSession: mocks.getSession } }),
  AuthConfigurationError: class AuthConfigurationError extends Error {},
}))

vi.mock('@/lib/neon', () => ({
  withUserContext: mocks.withUserContext,
}))

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, PATCH } from '@/app/api/profile/route'

const authUserId = 'neon-auth-user'
const appUserId = getApplicationUserId(authUserId)
const profile = {
  id: appUserId,
  email: 'person@example.test',
  display_name: 'Test Person',
  avatar_url: null,
  bio: null,
  country_code: null,
  language: 'en',
  phone_number: null,
  location: null,
  skills: [],
  languages: [],
  emergency_contact_name: null,
  emergency_contact_phone: null,
  is_volunteer: false,
  is_verified: false,
  role: 'user',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

describe('Neon-backed legacy profile API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.rateLimit.mockResolvedValue(null)
    mocks.getSession.mockResolvedValue({
      user: { id: authUserId, email: profile.email, name: profile.display_name },
    })
    mocks.withUserContext.mockResolvedValue({ rows: [profile] })
  })

  it('rejects unauthenticated access without querying the database', async () => {
    mocks.getSession.mockResolvedValue(null)

    const response = await GET(new NextRequest('http://localhost/api/profile'))

    expect(response.status).toBe(401)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })

  it('loads the profile using the authenticated Neon user mapping', async () => {
    const response = await GET(new NextRequest('http://localhost/api/profile'))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ profile })
    expect(mocks.withUserContext).toHaveBeenCalledWith(appUserId, expect.any(Function))
  })

  it('rejects invalid updates without writing to the database', async () => {
    const request = new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    })

    const response = await PATCH(request)

    expect(response.status).toBe(400)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })

  it('rejects an empty update without creating a profile row', async () => {
    const request = new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })

    const response = await PATCH(request)

    expect(response.status).toBe(400)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })

  it('updates camel-case form fields through the authenticated Neon profile', async () => {
    const updatedProfile = {
      ...profile,
      display_name: 'Updated Person',
      location: 'Field Office',
    }
    mocks.withUserContext
      .mockResolvedValueOnce({ rows: [profile] })
      .mockResolvedValueOnce({ rows: [updatedProfile] })

    const request = new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        displayName: updatedProfile.display_name,
        location: updatedProfile.location,
      }),
    })

    const response = await PATCH(request)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ profile: updatedProfile })
    expect(mocks.withUserContext).toHaveBeenCalledTimes(2)
    expect(mocks.withUserContext).toHaveBeenNthCalledWith(2, appUserId, expect.any(Function))
  })

  it('normalizes profile phone numbers to E.164 before storing them', async () => {
    const phoneNumber = '+15551234567'
    const updatedProfile = { ...profile, phone_number: phoneNumber }
    const query = vi.fn().mockResolvedValue({ rows: [updatedProfile] })
    mocks.withUserContext
      .mockResolvedValueOnce({ rows: [profile] })
      .mockImplementationOnce(async (_userId, operation) => operation({ query }))

    const response = await PATCH(new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone_number: '+1 (555) 123-4567' }),
    }))

    expect(response.status).toBe(200)
    expect(query.mock.calls[0][1]).toContain(phoneNumber)
  })

  it('rejects phone numbers without an E.164 country code before querying Neon', async () => {
    const response = await PATCH(new NextRequest('http://localhost/api/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone_number: '555-123-4567' }),
    }))

    expect(response.status).toBe(400)
    expect(mocks.withUserContext).not.toHaveBeenCalled()
  })
})
