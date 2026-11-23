import { beforeEach, describe, expect, it, vi } from 'vitest'

const { sendSMS } = vi.hoisted(() => ({ sendSMS: vi.fn() }))
vi.mock('@/lib/sms-ussd-service', () => ({ sendSMS }))

import { safeGetMapboxRoute, safeSendSMS } from '@/lib/external-apis'
import { circuitBreakers } from '@/lib/circuit-breaker'

describe('SMS circuit breaker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    circuitBreakers.twilio.state = 'CLOSED'
    circuitBreakers.twilio.failureCount = 0
    circuitBreakers.twilio.nextAttemptAt = null
  })

  it('counts explicit delivery failures and uses a retryable open-circuit fallback', async () => {
    sendSMS.mockResolvedValue({ success: false, messageId: '', error: 'SMS delivery failed.' })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    try {
      const results = await Promise.all(
        Array.from({ length: 5 }, () => safeSendSMS({
          phoneNumber: '+15551234567',
          messageText: 'Check in',
          messageType: 'CHECKIN',
        })),
      )
      const fallbackResult = await safeSendSMS({
        phoneNumber: '+15551234567',
        messageText: 'Check in',
        messageType: 'CHECKIN',
      })

      expect(results.every((result) => !result.success)).toBe(true)
      expect(circuitBreakers.twilio.state).toBe('OPEN')
      expect(fallbackResult.error).toContain('Inngest retry required')
      expect(sendSMS).toHaveBeenCalledTimes(5)
      expect(warn).toHaveBeenCalledWith(
        JSON.stringify({ event: 'sms_circuit_breaker_fallback', provider: 'sms' }),
      )
    } finally {
      warn.mockRestore()
      error.mockRestore()
      circuitBreakers.twilio.state = 'CLOSED'
      circuitBreakers.twilio.failureCount = 0
      circuitBreakers.twilio.nextAttemptAt = null
    }
  })
})

describe('Mapbox circuit breaker', () => {
  beforeEach(() => {
    circuitBreakers.mapbox.state = 'CLOSED'
    circuitBreakers.mapbox.failureCount = 0
    circuitBreakers.mapbox.nextAttemptAt = null
  })

  it('rejects instead of returning fabricated route data when Mapbox is unavailable', async () => {
    const originalToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN

    try {
      await expect(safeGetMapboxRoute([0, 0], [1, 1])).rejects.toThrow('Missing Mapbox Token')
    } finally {
      if (originalToken === undefined) delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN
      else process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = originalToken
    }
  })
})
