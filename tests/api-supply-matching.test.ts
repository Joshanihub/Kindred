import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getCurrentApplicationUser, withUserContext, query, rateLimit, send } = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
  rateLimit: vi.fn(),
  send: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser }))
vi.mock('@/lib/neon', () => ({ withUserContext }))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit }
})
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: vi.fn() } }))
vi.mock('@/inngest/client', () => ({ inngest: { send } }))

import { GET, PATCH, POST, PUT } from '@/app/api/supply-matching/route'
import { findMatches } from '@/lib/ai-matching-engine'

const user = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  email: 'user@example.com',
  role: 'user' as const,
}

describe('supply matching API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    send.mockResolvedValue(undefined)
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
    query.mockResolvedValue({ rows: [], rowCount: 0 })
  })

  it('lists open requests from Neon for anonymous visitors', async () => {
    query.mockResolvedValue({ rows: [{ id: 'request-1', status: 'open' }] })

    const response = await GET(new NextRequest('http://localhost/api/supply-matching?type=requests'))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ requests: [{ id: 'request-1' }] })
    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    expect(query).toHaveBeenCalledWith(expect.stringContaining('public.supply_requests'))
  })

  it('requires a Neon-authenticated application user to create a listing', async () => {
    getCurrentApplicationUser.mockResolvedValue(null)

    const response = await POST(new NextRequest('http://localhost/api/supply-matching', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'request',
        supply_type: 'water',
        quantity: 20,
        unit: 'liters',
        location_name: 'North district',
      }),
    }))

    expect(response.status).toBe(401)
    expect(query).not.toHaveBeenCalled()
  })

  it('creates a supply request under the authenticated application user', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)
    query.mockResolvedValue({ rows: [{ id: 'request-1', user_id: user.id, status: 'open' }] })

    const response = await POST(new NextRequest('http://localhost/api/supply-matching', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'request',
        supply_type: 'water',
        quantity: 20,
        unit: 'liters',
        location_name: 'North district',
      }),
    }))

    expect(response.status).toBe(201)
    expect(withUserContext).toHaveBeenCalledWith(user.id, expect.any(Function))
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO public.supply_requests'),
      expect.arrayContaining([user.id]),
    )
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ name: 'supply.created' }))
  })

  it.each([
    { type: 'request', status: 'fulfilled' },
    { type: 'offer', status: 'delivered' },
    { type: 'offer', status: 'expired' },
  ])('allows the $status status for a $type listing', async ({ type, status }) => {
    getCurrentApplicationUser.mockResolvedValue(user)
    const supplyId = '550e8400-e29b-41d4-a716-446655440004'
    query.mockResolvedValueOnce({ rows: type === 'request' ? [{ id: supplyId, status: 'open' }] : [] })
    if (type === 'offer') {
      query.mockResolvedValueOnce({ rows: [{ id: supplyId, status: 'available' }] })
    }
    query.mockResolvedValueOnce({ rows: [{ id: supplyId, status }] })

    const response = await PATCH(new NextRequest('http://localhost/api/supply-matching', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ supply_id: supplyId, status }),
    }))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ item: { id: supplyId, status } })
  })

  it('rejects a match quantity greater than either available balance', async () => {
    getCurrentApplicationUser.mockResolvedValue(user)
    query
      .mockResolvedValueOnce({ rows: [{
        request_id: '550e8400-e29b-41d4-a716-446655440001',
        user_id: user.id,
        supply_type: 'water',
        quantity: 10,
        unit: 'liters',
        status: 'open',
      }] })
      .mockResolvedValueOnce({ rows: [{
        offer_id: '550e8400-e29b-41d4-a716-446655440002',
        supplier_id: '550e8400-e29b-41d4-a716-446655440003',
        supply_type: 'water',
        quantity: 4,
        unit: 'liters',
        status: 'available',
      }] })
      .mockResolvedValueOnce({ rows: [{ request_remaining: 10, offer_remaining: 4 }] })

    const response = await PUT(new NextRequest('http://localhost/api/supply-matching', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        request_id: '550e8400-e29b-41d4-a716-446655440001',
        offer_id: '550e8400-e29b-41d4-a716-446655440002',
        quantity_matched: 5,
      }),
    }))

    expect(response.status).toBe(409)
    expect(query).toHaveBeenCalledTimes(3)
  })

  it('limits tier match suggestions to remaining quantities', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 'request-1', supply_type: 'water', quantity: 5, unit: 'liters' }] })
      .mockResolvedValueOnce({ rows: [{ id: 'offer-1', supply_type: 'water', quantity: 3, unit: 'liters' }] })

    const matches = await findMatches({
      requestType: 'water',
      userId: user.id,
      requirements: {},
      urgency: 'medium',
      location: undefined,
      preferences: undefined,
    })

    expect(matches).toEqual([{ request_id: 'request-1', offer_id: 'offer-1', quantity_matched: 3 }])
    expect(query).toHaveBeenCalledTimes(2)
    expect(query).toHaveBeenCalledWith(expect.stringContaining('supply_matches'), expect.arrayContaining([user.id]))
  })
})