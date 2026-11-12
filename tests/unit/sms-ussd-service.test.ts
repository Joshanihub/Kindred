import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { query, withUserContext } = vi.hoisted(() => {
  const query = vi.fn()
  const withUserContext = vi.fn(
    async (
      _userId: string | null,
      operation: (client: { query: typeof query }) => Promise<unknown>,
    ) => operation({ query }),
  )
  return { query, withUserContext }
})

vi.mock('@/lib/neon', () => ({ withUserContext }))
vi.mock('@/lib/error-logger', () => ({ errorLogger: { logServerError: vi.fn() } }))

import { createUSSDSession, sendSMS, updateUSSDSession } from '@/lib/sms-ussd-service'
import { decryptJsonPayload, encryptJsonPayload, hashJsonPayload } from '@/lib/server-encryption'

describe('Neon-backed SMS and USSD service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.SMS_PROVIDER = 'TWILIO'
    process.env.TWILIO_ACCOUNT_SID = 'AC0123456789abcdef0123456789abcdef'
    process.env.TWILIO_AUTH_TOKEN = 'mock-twilio-auth-token'
    process.env.TWILIO_PHONE_NUMBER = '+15557654321'
  })

  it('encrypts SMS details before reserving delivery and persists provider success', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 'sms-row-1' }], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
    const fetch = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ sid: 'SM0123456789abcdef0123456789abcdef' }),
      { status: 201 },
    ))
    vi.stubGlobal('fetch', fetch)

    const result = await sendSMS({
      phoneNumber: '+15551234567',
      messageText: 'Check in',
      messageType: 'CHECKIN',
      idempotencyKey: 'delivery-attempt-1',
      userId: '4a5e7ee2-4c7f-4f5f-9ae5-e65e3373d5f7',
    })

    expect(result).toEqual({ success: true, messageId: 'SM0123456789abcdef0123456789abcdef' })
    expect(withUserContext).toHaveBeenCalledWith(null, expect.any(Function))
    const insertedValues = query.mock.calls[0]?.[1] as unknown[]
    expect(insertedValues[0]).toBe('4a5e7ee2-4c7f-4f5f-9ae5-e65e3373d5f7')
    expect(insertedValues[1]).toBe(hashJsonPayload({ phoneNumber: '+15551234567' }))
    expect(insertedValues[2]).not.toContain('15551234567')
    expect(decryptJsonPayload(insertedValues[2] as string)).toEqual({
      phoneNumber: '+15551234567',
      messageText: 'Check in',
    })
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/Messages.json'),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })

  it('returns a previously sent message for an identical idempotency key', async () => {
    query
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({
        rows: [{
          id: 'sms-row-1',
          details_hash: hashJsonPayload({ phoneNumber: '+15551234567', messageText: 'Check in' }),
          provider_id: 'SM0123456789abcdef0123456789abcdef',
          status: 'SENT',
        }],
        rowCount: 1,
      })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    const result = await sendSMS({
      phoneNumber: '+15551234567',
      messageText: 'Check in',
      messageType: 'CHECKIN',
      idempotencyKey: 'delivery-attempt-1',
    })

    expect(result).toEqual({ success: true, messageId: 'SM0123456789abcdef0123456789abcdef' })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('does not retry a provider request with an unknown delivery outcome', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 'sms-row-1' }], rowCount: 1 })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network timeout')))

    const result = await sendSMS({
      phoneNumber: '+15551234567',
      messageText: 'Check in',
      messageType: 'CHECKIN',
      idempotencyKey: 'delivery-attempt-1',
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('outcome is unknown')
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('keeps a pending reservation when the provider returns a server error', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 'sms-row-1' }], rowCount: 1 })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))

    const result = await sendSMS({
      phoneNumber: '+15551234567',
      messageText: 'Check in',
      messageType: 'CHECKIN',
      idempotencyKey: 'delivery-attempt-1',
    })

    expect(result.success).toBe(false)
    expect(result.error).toContain('outcome is unknown')
    expect(query).toHaveBeenCalledTimes(1)
  })

  it('fails closed without an encryption key before contacting the SMS provider', async () => {
    const encryptionKey = process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
    delete process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    try {
      const result = await sendSMS({
        phoneNumber: '+15551234567',
        messageText: 'Check in',
        messageType: 'CHECKIN',
        idempotencyKey: 'delivery-attempt-1',
      })

      expect(result.success).toBe(false)
      expect(result.error).toBe('SMS delivery could not be completed.')
      expect(query).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    } finally {
      if (encryptionKey === undefined) {
        delete process.env.MEDICAL_RECORDS_ENCRYPTION_KEY
      } else {
        process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = encryptionKey
      }
    }
  })

  it('stores USSD phone and session responses encrypted', async () => {
    query
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [{
          encrypted_session_data: encryptJsonPayload({}).encryptedPayload,
          current_menu: 'MAIN',
          language: 'en',
          status: 'ACTIVE',
        }],
        rowCount: 1,
      })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })

    const session = await createUSSDSession(
      '+15551234567',
      'en',
      '4a5e7ee2-4c7f-4f5f-9ae5-e65e3373d5f7',
    )
    const insertValues = query.mock.calls[0]?.[1] as unknown[]
    expect(insertValues[1]).toBe('4a5e7ee2-4c7f-4f5f-9ae5-e65e3373d5f7')
    expect(insertValues[2]).toBe(hashJsonPayload({ phoneNumber: '+15551234567' }))
    expect(decryptJsonPayload(insertValues[3] as string)).toEqual({ phoneNumber: '+15551234567' })
    expect(insertValues[3]).not.toContain('15551234567')

    const updated = await updateUSSDSession(session.sessionId, 'MAIN', '1')
    const updateValues = query.mock.calls[2]?.[1] as unknown[]
    expect(updated.nextMenu).toBe('HELP_MENU')
    expect(decryptJsonPayload(updateValues[2] as string)).toEqual({ MAIN: '1' })
  })
})
