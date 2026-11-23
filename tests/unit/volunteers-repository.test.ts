import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  withUserContext: vi.fn(),
  query: vi.fn(),
}))

vi.mock('@/lib/neon', () => ({
  withUserContext: mocks.withUserContext,
}))

import {
  getUserVolunteerRegistrations,
  logVolunteerHours,
  registerForVolunteerEvent,
} from '@/lib/db/volunteers'

const userId = '11111111-1111-4111-8111-111111111111'
const eventId = '22222222-2222-4222-8222-222222222222'
const registrationId = '33333333-3333-4333-8333-333333333333'

describe('Neon volunteer repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.withUserContext.mockImplementation(
      async (_userId: string | null, operation: (client: { query: typeof mocks.query }) => Promise<unknown>) =>
        operation({ query: mocks.query }),
    )
  })

  it('scopes registration reads to the authenticated user context and id', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] })

    await getUserVolunteerRegistrations(userId)

    expect(mocks.withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(mocks.query).toHaveBeenCalledWith(expect.stringContaining('WHERE registration.user_id = $1'), [userId])
  })

  it('locks the event before inserting a registration and handles capacity conflicts', async () => {
    mocks.query
      .mockResolvedValueOnce({ rows: [{
        id: eventId,
        event_date: new Date(Date.now() + 60_000).toISOString(),
        needed_volunteers: 1,
        confirmed_volunteers: 0,
      }] })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({
        rows: [{
          id: registrationId,
          event_id: eventId,
          user_id: userId,
          status: 'registered',
          hours_logged: null,
          created_at: '2026-11-01T00:00:00.000Z',
        }],
      })

    const outcome = await registerForVolunteerEvent(userId, eventId)

    expect(outcome.kind).toBe('created')
    expect(mocks.query.mock.calls[0]?.[0]).toContain('FOR UPDATE')
    expect(mocks.query).toHaveBeenCalledTimes(3)
  })

  it('does not insert when the event is already full', async () => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [{
          id: eventId,
          event_date: new Date(Date.now() + 60_000).toISOString(),
          needed_volunteers: 1,
          confirmed_volunteers: 1,
        }],
      })
      .mockResolvedValueOnce({ rows: [] })

    await expect(registerForVolunteerEvent(userId, eventId)).resolves.toEqual({
      kind: 'event_full',
    })
    expect(mocks.query).toHaveBeenCalledTimes(2)
  })

  it('does not allow registration when an event has already started', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{
      id: eventId,
      event_date: new Date(Date.now() - 60_000).toISOString(),
      needed_volunteers: 5,
      confirmed_volunteers: 0,
    }] })

    await expect(registerForVolunteerEvent(userId, eventId)).resolves.toEqual({ kind: 'event_closed' })
    expect(mocks.query).toHaveBeenCalledOnce()
  })

  it('returns not found without querying registrations for an unknown event', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [], rowCount: 0 })

    await expect(registerForVolunteerEvent(userId, eventId)).resolves.toEqual({
      kind: 'not_found',
    })
    expect(mocks.query).toHaveBeenCalledOnce()
  })

  it('updates hours with an owner predicate', async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] })

    await logVolunteerHours({ userId, registrationId, hours: 2 })

    expect(mocks.withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = $1 AND user_id = $2'),
      [registrationId, userId, 2],
    )
  })
})
