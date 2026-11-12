import { createHash } from 'node:crypto'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getCurrentApplicationUser, withUserContext, query, rateLimit } = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  withUserContext: vi.fn(),
  query: vi.fn(),
  rateLimit: vi.fn(),
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/auth/application-user', () => ({ getCurrentApplicationUser }))
vi.mock('@/lib/neon', () => ({ withUserContext }))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit }
})
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: vi.fn() } }))

import { GET, POST } from '@/app/api/supply-chain/route'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const donationId = '550e8400-e29b-41d4-a716-446655440001'

describe('supply chain API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    withUserContext.mockImplementation(async (_userId, operation) => operation({ query }))
    query.mockResolvedValue({ rows: [], rowCount: 0 })
  })

  it('requires an authenticated user and valid donation id to list transactions', async () => {
    getCurrentApplicationUser.mockResolvedValue(null)

    const unauthenticated = await GET(new NextRequest('http://localhost/api/supply-chain?donation_id=' + donationId))
    expect(unauthenticated.status).toBe(401)

    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'user' })
    const invalidQuery = await GET(new NextRequest('http://localhost/api/supply-chain?donation_id=invalid'))
    expect(invalidQuery.status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('returns only the authenticated participant transactions for a donation', async () => {
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'user' })
    query.mockResolvedValue({ rows: [{ id: 'transaction-1', donation_id: donationId }] })

    const response = await GET(new NextRequest(`http://localhost/api/supply-chain?donation_id=${donationId}`))

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ transactions: [{ id: 'transaction-1' }] })
    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenCalledWith(expect.stringContaining('public.supply_chain_transactions'), [donationId, false, userId])
  })

  it('rejects unauthorized users and non-moderators from recording transactions', async () => {
    const body = {
      donation_id: donationId,
      from_entity: 'Warehouse',
      to_entity: 'Distribution center',
      supply_type: 'water',
      quantity: 25,
    }
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'user' })

    const response = await POST(new NextRequest('http://localhost/api/supply-chain', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }))

    expect(response.status).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it('requires an idempotency key before recording a transaction', async () => {
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'moderator' })

    const response = await POST(new NextRequest('http://localhost/api/supply-chain', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        donation_id: donationId,
        from_entity: 'Warehouse',
        to_entity: 'Distribution center',
        supply_type: 'water',
        quantity: 25,
      }),
    }))

    expect(response.status).toBe(400)
    expect(query).not.toHaveBeenCalled()
  })

  it('records a validated transaction in Neon for a moderator', async () => {
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'moderator' })
    query
      .mockResolvedValueOnce({ rows: [{ user_id: userId }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 'transaction-1', donation_id: donationId }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })

    const response = await POST(new NextRequest('http://localhost/api/supply-chain', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'supply-request-1' },
      body: JSON.stringify({
        donation_id: donationId,
        from_entity: 'Warehouse',
        to_entity: 'Distribution center',
        supply_type: 'water',
        quantity: 25,
      }),
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ transaction: { id: 'transaction-1' } })
    expect(withUserContext).toHaveBeenCalledWith(userId, expect.any(Function))
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO public.idempotency_keys'),
      [userId, 'supply-request-1', expect.any(String)],
    )
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO public.supply_chain_transactions'),
      [donationId, 'Warehouse', null, 'Distribution center', null, null, 'water', 25, null],
    )
  })

  it('replays a completed transaction response for the same key and payload', async () => {
    getCurrentApplicationUser.mockResolvedValue({ id: userId, email: 'user@example.com', role: 'moderator' })
    const requestBody = {
      donation_id: donationId,
      from_entity: 'Warehouse',
      to_entity: 'Distribution center',
      supply_type: 'water',
      quantity: 25,
    }
    const requestHash = createHash('sha256').update(JSON.stringify(requestBody)).digest('hex')
    query
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({
        rows: [{
          request_hash: requestHash,
          response_status: 201,
          response_body: { transaction: { id: 'transaction-1' } },
        }],
        rowCount: 1,
      })

    const response = await POST(new NextRequest('http://localhost/api/supply-chain', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'supply-request-1' },
      body: JSON.stringify(requestBody),
    }))

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ transaction: { id: 'transaction-1' } })
    expect(query).toHaveBeenCalledTimes(2)
  })
})
