import { beforeEach, describe, expect, it, vi } from 'vitest'

const { safeSendSMS } = vi.hoisted(() => ({ safeSendSMS: vi.fn() }))
vi.mock('@/lib/external-apis', () => ({ safeSendSMS }))

import { createSmsRetry, deliverSmsBatch } from '@/inngest/functions/send-bulk-sms'

describe('bulk SMS delivery', () => {
  beforeEach(() => vi.clearAllMocks())

  it('counts explicit provider failures as retryable failures', async () => {
    safeSendSMS
      .mockResolvedValueOnce({ success: true, messageId: 'message-1' })
      .mockResolvedValueOnce({ success: false, messageId: '', error: 'provider unavailable' })
      .mockRejectedValueOnce(new Error('network unavailable'))

    const recipients = [
      { phone: '+15551234567' },
      { phone: '+15557654321' },
      { phone: '+15559876543' },
    ]
    const result = await deliverSmsBatch(recipients, 'Check in', 'delivery-key')

    expect(result.successful).toBe(1)
    expect(result.failedRecipients).toEqual(recipients.slice(1))
  })

  it('retries only failed recipients with exponential delay and stops after five retries', () => {
    const failedRecipients = [{ phone: '+15551234567' }]
    const retry = createSmsRetry(failedRecipients, 'Check in', 'request-hash', 2, 'delivery-key')

    expect(retry).toEqual({
      nextAttempt: 3,
      delay: '4m',
      data: {
        recipients: failedRecipients,
        message: 'Check in',
        idempotencyKey: 'request-hash:retry:3',
        deliveryKey: 'delivery-key',
        attempt: 3,
      },
    })
    expect(createSmsRetry(failedRecipients, 'Check in', 'request-hash', 5)).toBeNull()
  })
})
