import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  reserveIdempotency: vi.fn(),
  completeIdempotency: vi.fn(),
  campaignExists: vi.fn(),
  insertOrGetDonation: vi.fn(),
  listDonations: vi.fn(),
  rateLimit: vi.fn(),
  safeStripeCreatePaymentIntent: vi.fn(),
  safeStripeRetrievePaymentIntent: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))

vi.mock('@/lib/db/donations', () => ({
  insertOrGetDonation: mocks.insertOrGetDonation,
  listDonations: mocks.listDonations,
}))

vi.mock('@/lib/db/campaigns', () => ({
  campaignExists: mocks.campaignExists,
}))

vi.mock('@/lib/db/idempotency', () => ({
  reserveIdempotency: mocks.reserveIdempotency,
  completeIdempotency: mocks.completeIdempotency,
}))
vi.mock('@/lib/api-security', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-security')>()
  return { ...actual, rateLimit: mocks.rateLimit }
})

vi.mock('@/lib/stripe', () => ({
  safeStripeCreatePaymentIntent: mocks.safeStripeCreatePaymentIntent,
  safeStripeRetrievePaymentIntent: mocks.safeStripeRetrievePaymentIntent,
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { GET, POST } from '@/app/api/donations/route'

const appUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'donor@example.com',
  role: 'user' as const,
}
const campaignId = '22222222-2222-4222-8222-222222222222'
const requestBody = {
  campaignId,
  amount: 50,
  anonymous: false,
  donorEmail: 'donor@example.com',
}

function createPostRequest(
  body: unknown = requestBody,
  idempotencyKey = 'donation-key-1',
): NextRequest {
  return new NextRequest('http://localhost/api/donations', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey,
      origin: 'http://localhost',
    },
    body: JSON.stringify(body),
  })
}

describe('Donations API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue(appUser)
    mocks.reserveIdempotency.mockResolvedValue({ kind: 'new' })
    mocks.completeIdempotency.mockResolvedValue(undefined)
    mocks.campaignExists.mockResolvedValue(true)
    mocks.insertOrGetDonation.mockResolvedValue({ id: 'donation-123' })
    mocks.listDonations.mockResolvedValue([{ id: 'donation-123' }])
    mocks.rateLimit.mockResolvedValue(null)
    mocks.safeStripeCreatePaymentIntent.mockResolvedValue({
      id: 'pi_test123',
      client_secret: 'secret_test',
      amount: 5000,
      status: 'requires_payment_method',
    })
    mocks.safeStripeRetrievePaymentIntent.mockResolvedValue({
      client_secret: 'secret_test',
      amount: 5000,
      status: 'requires_payment_method',
    })
  })

  it('creates a Stripe intent and Neon donation using a body-bound idempotency key', async () => {
    const response = await POST(createPostRequest())
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      donationId: 'donation-123',
      clientSecret: 'secret_test',
      amount: 50,
      status: 'requires_payment_method',
    })
    expect(mocks.reserveIdempotency).toHaveBeenCalledWith(
      appUser.id,
      '/api/donations',
      'donation-key-1',
      expect.stringMatching(/^[0-9a-f]{64}$/),
    )
    expect(mocks.safeStripeCreatePaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 5000, currency: 'usd' }),
      expect.stringMatching(/^accord-donation-[0-9a-f]{64}$/),
    )
    expect(mocks.insertOrGetDonation).toHaveBeenCalledWith({
      requesterUserId: appUser.id,
      userId: appUser.id,
      campaignId,
      amount: 5000,
      anonymous: false,
      message: null,
      paymentIntentId: 'pi_test123',
    })
    expect(mocks.completeIdempotency).toHaveBeenCalledWith(
      appUser.id,
      '/api/donations',
      'donation-key-1',
      200,
      {
        donationId: 'donation-123',
        amount: 50,
        status: 'requires_payment_method',
        paymentIntentId: 'pi_test123',
      },
    )
  })

  it('replays a completed response without creating another Stripe intent', async () => {
    mocks.reserveIdempotency.mockResolvedValueOnce({
      kind: 'replay',
      status: 200,
      body: {
        donationId: 'donation-123',
        amount: 50,
        status: 'requires_payment_method',
        paymentIntentId: 'pi_test123',
      },
    })

    const response = await POST(createPostRequest())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      donationId: 'donation-123',
      clientSecret: 'secret_test',
      amount: 50,
      status: 'requires_payment_method',
    })
    expect(mocks.safeStripeCreatePaymentIntent).not.toHaveBeenCalled()
    expect(mocks.insertOrGetDonation).not.toHaveBeenCalled()
  })

  it('rejects reusing a key with a different validated request body', async () => {
    mocks.reserveIdempotency.mockResolvedValueOnce({ kind: 'mismatch' })

    const response = await POST(createPostRequest({ ...requestBody, amount: 75 }))

    expect(response.status).toBe(409)
    expect(mocks.safeStripeCreatePaymentIntent).not.toHaveBeenCalled()
  })

  it('requires an idempotency key', async () => {
    const request = createPostRequest()
    request.headers.delete('idempotency-key')

    const response = await POST(request)

    expect(response.status).toBe(400)
    expect(mocks.reserveIdempotency).not.toHaveBeenCalled()
  })

  it('returns 404 for a campaign that is not visible to the authenticated user', async () => {
    mocks.campaignExists.mockResolvedValueOnce(false)

    const response = await POST(createPostRequest())

    expect(response.status).toBe(404)
    expect(mocks.safeStripeCreatePaymentIntent).not.toHaveBeenCalled()
  })

  it('returns a retryable failure when Neon persistence fails after Stripe succeeds', async () => {
    mocks.insertOrGetDonation.mockRejectedValueOnce(new Error('database unavailable'))

    const response = await POST(createPostRequest())

    expect(response.status).toBe(500)
    expect(mocks.logServerError).toHaveBeenCalled()
    expect(mocks.completeIdempotency).not.toHaveBeenCalled()
  })

  it('rejects unauthenticated donation reads', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValueOnce(null)

    const response = await GET(new NextRequest('http://localhost/api/donations'))

    expect(response.status).toBe(401)
    expect(mocks.listDonations).not.toHaveBeenCalled()
  })

  it('prevents a user from querying another application user’s donations', async () => {
    const response = await GET(new NextRequest(
      `http://localhost/api/donations?userId=33333333-3333-4333-8333-333333333333`,
    ))

    expect(response.status).toBe(403)
    expect(mocks.listDonations).not.toHaveBeenCalled()
  })

  it('lists donations through the authenticated Neon user context', async () => {
    const response = await GET(new NextRequest(
      `http://localhost/api/donations?campaignId=${campaignId}`,
    ))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ id: 'donation-123' }])
    expect(mocks.listDonations).toHaveBeenCalledWith(appUser.id, null, campaignId)
  })
})
