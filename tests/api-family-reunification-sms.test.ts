import { createHmac } from 'node:crypto'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { createSafetyCheckin, findUserIdByPhone, rateLimit } = vi.hoisted(() => ({
  createSafetyCheckin: vi.fn(),
  findUserIdByPhone: vi.fn(),
  rateLimit: vi.fn(),
}))

vi.mock('@/lib/db/family-safety', () => ({ createSafetyCheckin, findUserIdByPhone }))
vi.mock('@/lib/api-security', () => ({ rateLimit }))
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: vi.fn() } }))

import { parseSafetyStatus, POST } from '@/app/api/family-reunification/sms/route'

const userId = '550e8400-e29b-41d4-a716-446655440000'
const requestUrl = 'https://kindred.example/api/family-reunification/sms'
const messageId = 'SM0123456789abcdef0123456789abcdef'

function signedRequest(
  body: string,
  signatureValid = true,
  providerMessageId = messageId,
  from = '+15551234567',
) {
  const form = new FormData()
  form.set('From', from)
  form.set('Body', body)
  form.set('MessageSid', providerMessageId)
  form.set('To', '+15557654321')

  const request = new NextRequest(requestUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  })
  Object.defineProperty(request, 'formData', { value: async () => form })

  const params = Object.fromEntries(form.entries())
  const signed = Object.keys(params)
    .sort()
    .reduce((acc, key) => `${acc}${key}${params[key]}`, request.url)
  const signature = createHmac('sha1', process.env.TWILIO_AUTH_TOKEN ?? '')
    .update(signed)
    .digest('base64')
  request.headers.set('x-twilio-signature', signatureValid ? signature : 'invalid')
  return request
}

describe('family reunification SMS webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
    findUserIdByPhone.mockResolvedValue(userId)
    createSafetyCheckin.mockResolvedValue({ id: 'checkin-1' })
    process.env.TWILIO_AUTH_TOKEN = 'mock-twilio-auth-token'
  })

  it('stores a signed SMS check-in once under its Twilio message id', async () => {
    const response = await POST(signedRequest('I am safe'))

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('ACCORD received your safety check-in.')
    expect(createSafetyCheckin).toHaveBeenCalledWith(userId, {
      status: 'safe',
      message: 'I am safe',
      sentVia: 'sms',
      providerMessageId: messageId,
    })
  })

  it('rejects invalid provider signatures before looking up or storing the user', async () => {
    const response = await POST(signedRequest('help', false))

    expect(response.status).toBe(403)
    expect(findUserIdByPhone).not.toHaveBeenCalled()
    expect(createSafetyCheckin).not.toHaveBeenCalled()
  })

  it('normalizes formatted sender numbers before looking up the account', async () => {
    const response = await POST(signedRequest('safe', true, messageId, '+1 (555) 123-4567'))

    expect(response.status).toBe(200)
    expect(findUserIdByPhone).toHaveBeenCalledWith('+15551234567')
  })

  it('validates provider message IDs before accepting a webhook', async () => {
    const response = await POST(signedRequest('safe', true, 'invalid'))

    expect(response.status).toBe(400)
    expect(findUserIdByPhone).not.toHaveBeenCalled()
  })

  it('classifies help keywords and preserves ordinary messages', () => {
    expect(parseSafetyStatus('SOS, I need assistance')).toBe('needs_help')
    expect(parseSafetyStatus('At the shelter now')).toBe('message')
  })
})
