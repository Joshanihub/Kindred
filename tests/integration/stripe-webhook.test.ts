import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  rateLimit: vi.fn(),
  processStripeWebhook: vi.fn(),
  logServerError: vi.fn(),
}))

vi.mock('stripe', () => ({
  default: class StripeMock {
    webhooks = { constructEvent: mocks.constructEvent }
  },
}))

vi.mock('@/lib/api-security', () => ({
  rateLimit: mocks.rateLimit,
}))

vi.mock('@/lib/db/stripe-webhook', () => ({
  processStripeWebhook: mocks.processStripeWebhook,
}))

vi.mock('@/lib/error-logger', () => ({
  errorLogger: { logServerError: mocks.logServerError },
}))

import { POST } from '@/app/api/webhooks/stripe/route'

function createWebhookRequest(signature = 'valid-signature'): NextRequest {
  const request = new NextRequest('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    headers: { 'stripe-signature': signature },
    body: '{}',
  })

  Object.assign(request, { text: async () => '{}' })
  return request
}

describe('Stripe webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.STRIPE_SECRET_KEY = 'sk_test_webhook'
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_webhook'
    mocks.constructEvent.mockReturnValue({
      id: 'evt_test',
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_test' } },
    })
    mocks.rateLimit.mockResolvedValue(null)
    mocks.processStripeWebhook.mockResolvedValue('processed')
  })

  it('processes a validly signed event through Neon', async () => {
    const request = createWebhookRequest()
    const response = await POST(request)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ received: true })
    expect(mocks.rateLimit).toHaveBeenCalledWith(
      request,
      'stripe-webhook',
      300,
      60_000,
    )
    expect(mocks.processStripeWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'evt_test' }),
    )
  })

  it('acknowledges a previously processed duplicate event', async () => {
    mocks.processStripeWebhook.mockResolvedValueOnce('duplicate')

    const response = await POST(createWebhookRequest())

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ received: true, duplicate: true })
  })

  it('does not rate-limit or persist an invalid signature', async () => {
    mocks.constructEvent.mockImplementationOnce(() => {
      throw new Error('Invalid signature')
    })

    const response = await POST(createWebhookRequest('invalid-signature'))

    expect(response.status).toBe(400)
    expect(mocks.rateLimit).not.toHaveBeenCalled()
    expect(mocks.processStripeWebhook).not.toHaveBeenCalled()
  })

  it('does not call Neon when the durable limiter denies the request', async () => {
    mocks.rateLimit.mockResolvedValueOnce(
      NextResponse.json({ error: 'Too many requests' }, { status: 429 }),
    )

    const response = await POST(createWebhookRequest())

    expect(response.status).toBe(429)
    expect(mocks.processStripeWebhook).not.toHaveBeenCalled()
  })

  it('returns a retryable error when no donation matches the event', async () => {
    mocks.processStripeWebhook.mockResolvedValueOnce('retry')

    const response = await POST(createWebhookRequest())

    expect(response.status).toBe(500)
    expect(mocks.logServerError).toHaveBeenCalled()
  })

  it('returns a retryable error when the Neon transaction fails', async () => {
    mocks.processStripeWebhook.mockRejectedValueOnce(new Error('database unavailable'))

    const response = await POST(createWebhookRequest())

    expect(response.status).toBe(500)
    expect(mocks.logServerError).toHaveBeenCalled()
  })
})
