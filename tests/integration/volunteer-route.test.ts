import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  getVolunteerEvents: vi.fn(),
  getUserVolunteerRegistrations: vi.fn(),
  createVolunteerEvent: vi.fn(),
  registerForVolunteerEvent: vi.fn(),
  logVolunteerHours: vi.fn(),
  rateLimit: vi.fn(),
  logServerError: vi.fn(),
  apiResponse: vi.fn(),
}))

vi.mock('server-only', () => ({}))

vi.mock('@/lib/auth/server', () => ({
  AuthConfigurationError: class AuthConfigurationError extends Error {},
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/db/volunteers', () => ({
  getVolunteerEvents: mocks.getVolunteerEvents,
  getUserVolunteerRegistrations: mocks.getUserVolunteerRegistrations,
  createVolunteerEvent: mocks.createVolunteerEvent,
  registerForVolunteerEvent: mocks.registerForVolunteerEvent,
  logVolunteerHours: mocks.logVolunteerHours,
}))

vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

vi.mock('@/lib/logger', () => ({
  logger: { apiResponse: mocks.apiResponse },
}))

import { GET, POST } from '@/app/api/volunteer/route'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'volunteer@example.test',
  role: 'user' as const,
}
const causeId = '22222222-2222-4222-8222-222222222222'
const eventId = '33333333-3333-4333-8333-333333333333'
const event = {
  id: eventId,
  cause_id: causeId,
  title: 'Emergency supplies',
  description: null,
  location: 'Field office',
  event_date: '2026-12-01T10:00:00.000Z',
  duration_minutes: 120,
  needed_volunteers: 4,
  confirmed_volunteers: 1,
  impact_description: null,
  category: 'Logistics',
  skills_required: ['Driving'],
  created_by: user.id,
  created_at: '2026-11-01T10:00:00.000Z',
  cause: null,
}

function postRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/volunteer', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost',
    },
    body: JSON.stringify(body),
  })
}

describe('Neon volunteer API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue(user)
    mocks.getVolunteerEvents.mockResolvedValue([event])
    mocks.getUserVolunteerRegistrations.mockResolvedValue([])
    mocks.createVolunteerEvent.mockResolvedValue(event)
    mocks.registerForVolunteerEvent.mockResolvedValue({
      kind: 'created',
      registration: { id: eventId, event_id: eventId, user_id: user.id },
    })
    mocks.logVolunteerHours.mockResolvedValue(undefined)
    mocks.rateLimit.mockResolvedValue(null)
  })

  it('lists public upcoming events through the Neon repository', async () => {
    const response = await GET(new NextRequest('http://localhost/api/volunteer'))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([event])
    expect(mocks.getVolunteerEvents).toHaveBeenCalledWith({})
  })

  it('returns a single volunteer event for the detail route', async () => {
    const response = await GET(new NextRequest(`http://localhost/api/volunteer?eventId=${eventId}`))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(event)
    expect(mocks.getVolunteerEvents).toHaveBeenCalledWith({ eventId })
  })

  it('returns a conflict when the repository closes registration for a past event', async () => {
    mocks.registerForVolunteerEvent.mockResolvedValueOnce({ kind: 'event_closed' })

    const response = await POST(postRequest({ action: 'register', eventId }))

    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: 'EVENT_CLOSED' })
  })

  it('validates mutually exclusive query filters', async () => {
    const response = await GET(new NextRequest(
      `http://localhost/api/volunteer?eventId=${eventId}&causeId=${causeId}`,
    ))

    expect(response.status).toBe(400)
    expect(mocks.getVolunteerEvents).not.toHaveBeenCalled()
  })

  it('prevents a user from reading another user’s registrations', async () => {
    const response = await GET(new NextRequest(
      `http://localhost/api/volunteer?userId=44444444-4444-4444-8444-444444444444`,
    ))

    expect(response.status).toBe(403)
    expect(mocks.getUserVolunteerRegistrations).not.toHaveBeenCalled()
  })

  it('requires authentication before event creation', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValueOnce(null)

    const response = await POST(postRequest({
      action: 'create',
      causeId,
      title: 'Emergency supplies',
      eventDate: '2026-12-01T10:00:00.000Z',
    }))

    expect(response.status).toBe(401)
    expect(mocks.createVolunteerEvent).not.toHaveBeenCalled()
  })

  it('rejects malformed create payloads before database access', async () => {
    const response = await POST(postRequest({
      action: 'create',
      title: 'No cause or date',
    }))

    expect(response.status).toBe(400)
    expect(mocks.createVolunteerEvent).not.toHaveBeenCalled()
  })

  it('creates an event with the authenticated application user as owner', async () => {
    const response = await POST(postRequest({
      action: 'create',
      causeId,
      title: event.title,
      eventDate: event.event_date,
      category: event.category,
      skillsRequired: event.skills_required,
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual(event)
    expect(mocks.createVolunteerEvent).toHaveBeenCalledWith(expect.objectContaining({
      userId: user.id,
      causeId,
      title: event.title,
      skillsRequired: event.skills_required,
    }))
  })

  it('returns a conflict for an already-registered user', async () => {
    mocks.registerForVolunteerEvent.mockResolvedValueOnce({ kind: 'already_registered' })

    const response = await POST(postRequest({ action: 'register', eventId }))

    expect(response.status).toBe(409)
    expect(mocks.registerForVolunteerEvent).toHaveBeenCalledWith(user.id, eventId)
  })

  it('records hours only through the authenticated registration owner', async () => {
    const registration = {
      id: '55555555-5555-4555-8555-555555555555',
      event_id: eventId,
      user_id: user.id,
      status: 'attended',
      hours_logged: 2,
      created_at: event.created_at,
    }
    mocks.logVolunteerHours.mockResolvedValueOnce(registration)

    const response = await POST(postRequest({
      action: 'logHours',
      registrationId: registration.id,
      hours: 2,
    }))

    expect(response.status).toBe(200)
    expect(mocks.logVolunteerHours).toHaveBeenCalledWith({
      userId: user.id,
      registrationId: registration.id,
      hours: 2,
    })
  })
})
