import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const {
  getCurrentApplicationUser,
  createFamilyConnection,
  createMissingPerson,
  createSafetyCheckin,
  listFamilyData,
  listMissingPersons,
  rateLimit,
} = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  createFamilyConnection: vi.fn(),
  createMissingPerson: vi.fn(),
  createSafetyCheckin: vi.fn(),
  listFamilyData: vi.fn(),
  listMissingPersons: vi.fn(),
  rateLimit: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser }))
vi.mock('@/lib/db/family-safety', () => ({
  createFamilyConnection,
  createMissingPerson,
  createSafetyCheckin,
  deleteFamilyConnection: vi.fn(),
  deleteMissingPerson: vi.fn(),
  listFamilyData,
  listMissingPersons,
  updateFamilyConnection: vi.fn(),
  updateMissingPerson: vi.fn(),
}))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit }
})
vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: vi.fn() },
}))

import { GET, POST } from '@/app/api/family-reunification/route'
import { POST as postSafety } from '@/app/api/family-safety/route'

const user = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'user@example.com',
  role: 'user' as const,
}

describe('family safety APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    listMissingPersons.mockResolvedValue([])
    listFamilyData.mockResolvedValue({ checkins: [], family: [] })
  })

  it('lists only public missing-person data without requiring a session', async () => {
    const publicPerson = {
      id: 'missing-1',
      first_name: 'Alex',
      last_name: 'Example',
      status: 'missing',
    }
    listMissingPersons.mockResolvedValue([publicPerson])

    const response = await GET(new NextRequest(
      'http://localhost/api/family-reunification?endpoint=missing',
    ))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ missing_persons: [publicPerson] })
    expect(getCurrentApplicationUser).not.toHaveBeenCalled()
  })

  it('rejects unknown family endpoints', async () => {
    const response = await GET(new NextRequest(
      'http://localhost/api/family-reunification?endpoint=admin',
    ))

    expect(response.status).toBe(400)
    expect(listFamilyData).not.toHaveBeenCalled()
    expect(listMissingPersons).not.toHaveBeenCalled()
  })

  it('requires an authenticated user to submit a family search', async () => {
    getCurrentApplicationUser.mockResolvedValue(null)

    const response = await POST(new NextRequest('http://localhost/api/family-reunification', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'search',
        firstName: 'Alex',
        lastName: 'Example',
        lastKnownLocation: 'North district',
        relationship: 'Sibling',
        contactPhone: '+15551234567',
      }),
    }))

    expect(response.status).toBe(401)
    expect(createMissingPerson).not.toHaveBeenCalled()
  })

  it('stores the family search through the encrypted repository and returns the public record', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)
    createMissingPerson.mockResolvedValue({
      id: 'missing-1',
      first_name: 'Alex',
      last_name: 'Example',
      status: 'missing',
    })

    const response = await POST(new NextRequest('http://localhost/api/family-reunification', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'search',
        firstName: 'Alex',
        lastName: 'Example',
        lastKnownLocation: 'North district',
        relationship: 'Sibling',
        contactPhone: '+15551234567',
        contactEmail: 'reporter@example.test',
        notes: 'Last seen near the shelter.',
      }),
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({
      person: {
        id: 'missing-1',
        first_name: 'Alex',
        last_name: 'Example',
        status: 'missing',
      },
    })
    expect(createMissingPerson).toHaveBeenCalledWith(user.id, expect.objectContaining({
      first_name: 'Alex',
      last_name: 'Example',
      last_seen_location: 'North district',
      reporter_contact_phone: '+15551234567',
      reporter_contact_email: 'reporter@example.test',
      relationship: 'Sibling',
    }))
  })

  it('rejects invalid check-ins before accessing the database', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)

    const response = await postSafety(new NextRequest('http://localhost/api/family-safety', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'checkin',
        status: 'unknown',
        message: 'Please help.',
      }),
    }))

    expect(response.status).toBe(400)
    expect(createSafetyCheckin).not.toHaveBeenCalled()
  })
})
