import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({
  getCurrentApplicationUser: vi.fn(),
  getAuthenticatedServerClient: vi.fn(),
  isFeatureEnabled: vi.fn(),
  inngestSend: vi.fn(),
  createUSSDSession: vi.fn(),
}))

vi.mock('@/lib/auth/application-user', () => ({
  getCurrentApplicationUser: mocks.getCurrentApplicationUser,
}))
vi.mock('@/lib/supabase', () => ({
  getAuthenticatedServerClient: mocks.getAuthenticatedServerClient,
}))
vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: mocks.isFeatureEnabled,
}))
vi.mock('@/inngest/client', () => ({
  inngest: { send: mocks.inngestSend },
}))
vi.mock('@/lib/sms-ussd-service', () => ({
  createUSSDSession: mocks.createUSSDSession,
}))

import { POST } from '@/app/api/tiers/route'

const adminUser = {
  id: '4a5e7ee2-4c7f-4f5f-9ae5-e65e3373d5f7',
  email: 'admin@example.test',
  role: 'admin' as const,
}

function createRequest(action: string, payload: Record<string, unknown>, idempotencyKey?: string) {
  return new NextRequest('http://localhost/api/tiers', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
    },
    body: JSON.stringify({ action, payload }),
  })
}

describe('tier SMS and USSD routes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCurrentApplicationUser.mockResolvedValue(adminUser)
    mocks.getAuthenticatedServerClient.mockRejectedValue(new Error('Supabase must not be used for SMS/USSD'))
    mocks.isFeatureEnabled.mockResolvedValue(true)
    mocks.inngestSend.mockResolvedValue({ ids: ['inngest-event-1'] })
    mocks.createUSSDSession.mockResolvedValue({ sessionId: 'session-1', menu: { menuId: 'MAIN' } })
  })

  it('rejects unauthenticated SMS requests without initializing Supabase', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue(null)

    const response = await POST(createRequest(
      'send-sms',
      { phoneNumber: '+15551234567', message: 'Check in' },
      'request-1',
    ))

    expect(response.status).toBe(401)
    expect(mocks.getAuthenticatedServerClient).not.toHaveBeenCalled()
    expect(mocks.inngestSend).not.toHaveBeenCalled()
  })

  it('enqueues authenticated SMS with a stable delivery key and actor ID', async () => {
    const response = await POST(createRequest(
      'send-sms',
      { phoneNumber: '+15551234567', message: 'Check in' },
      'request-1',
    ))
    const body = await response.json()

    expect(response.status).toBe(202)
    expect(body.jobId).toBe('inngest-event-1')
    expect(mocks.getAuthenticatedServerClient).not.toHaveBeenCalled()
    expect(mocks.inngestSend).toHaveBeenCalledWith(expect.objectContaining({
      name: 'sms.bulk-send',
      data: expect.objectContaining({
        recipients: [{ phone: '+15551234567' }],
        deliveryKey: expect.any(String),
        userId: adminUser.id,
      }),
    }))
  })

  it('denies outbound SMS to an authenticated non-moderator', async () => {
    mocks.getCurrentApplicationUser.mockResolvedValue({ ...adminUser, role: 'user' })

    const response = await POST(createRequest(
      'send-sms',
      { phoneNumber: '+15551234567', message: 'Check in' },
      'request-1',
    ))

    expect(response.status).toBe(403)
    expect(mocks.inngestSend).not.toHaveBeenCalled()
    expect(mocks.getAuthenticatedServerClient).not.toHaveBeenCalled()
  })

  it('returns a generic error when Neon Auth is unavailable', async () => {
    mocks.getCurrentApplicationUser.mockRejectedValue(new Error('private configuration detail'))

    const response = await POST(createRequest(
      'send-sms',
      { phoneNumber: '+15551234567', message: 'Check in' },
      'request-1',
    ))
    const body = await response.json()

    expect(response.status).toBe(500)
    expect(body).toMatchObject({
      error: 'Something went wrong',
      code: 'INTERNAL_SERVER_ERROR',
      statusCode: 500,
    })
    expect(body.error).not.toContain('private configuration detail')
  })
})
