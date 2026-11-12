import { createHash } from 'node:crypto'
import { inngest } from '@/inngest/client'
import { safeSendSMS } from '@/lib/external-apis'
import { z } from 'zod'

const bulkSmsEventSchema = z.object({
  recipients: z.array(z.object({ phone: z.string().regex(/^\+[1-9]\d{6,14}$/) })).min(1).max(500),
  message: z.string().trim().min(1).max(1600),
  idempotencyKey: z.string().min(1).max(255),
  deliveryKey: z.string().min(1).max(255).optional(),
  userId: z.string().uuid().optional(),
  attempt: z.number().int().min(0).max(5).default(0),
})

type Recipient = z.infer<typeof bulkSmsEventSchema>['recipients'][number]

export async function deliverSmsBatch(
  recipients: Recipient[],
  message: string,
  deliveryKey: string,
  userId?: string,
): Promise<{ successful: number; failedRecipients: Recipient[] }> {
  const results = await Promise.allSettled(recipients.map((recipient) => {
    const idempotencyKey = createHash('sha256')
      .update(`${deliveryKey}:${recipient.phone}`)
      .digest('hex')
    return safeSendSMS({
      phoneNumber: recipient.phone,
      messageText: message,
      messageType: 'ALERT',
      idempotencyKey,
      userId,
    })
  }))
  const failedRecipients = recipients.filter((_, index) => {
    const result = results[index]
    return result?.status === 'rejected' || (result?.status === 'fulfilled' && !result.value.success)
  })

  return {
    successful: recipients.length - failedRecipients.length,
    failedRecipients,
  }
}

export function createSmsRetry(
  failedRecipients: Recipient[],
  message: string,
  idempotencyKey: string,
  attempt: number,
  deliveryKey = idempotencyKey,
  userId?: string,
): { nextAttempt: number; delay: string; data: z.infer<typeof bulkSmsEventSchema> } | null {
  if (failedRecipients.length === 0 || attempt >= 5) return null

  const nextAttempt = attempt + 1
  return {
    nextAttempt,
    delay: `${2 ** attempt}m`,
    data: {
      recipients: failedRecipients,
      message,
      idempotencyKey: `${idempotencyKey}:retry:${nextAttempt}`,
      deliveryKey,
      ...(userId ? { userId } : {}),
      attempt: nextAttempt,
    },
  }
}

export const sendBulkSms = inngest.createFunction(
  {
    id: 'send-bulk-sms',
    retries: 5,
    idempotency: 'event.data.idempotencyKey',
    triggers: [{ event: 'sms.bulk-send' }],
  },
  async ({ event, step }) => {
    const payload = bulkSmsEventSchema.parse(event.data)
    const { recipients, message, idempotencyKey, attempt, userId } = payload
    const deliveryKey = payload.deliveryKey ?? idempotencyKey

    const results = await step.run('send-all', async () => {
      return deliverSmsBatch(recipients, message, deliveryKey, userId)
    })

    console.info(JSON.stringify({
      event: 'bulk_sms_delivery_completed',
      eventId: event.id,
      attempted: recipients.length,
      successful: results.successful,
      failed: results.failedRecipients.length,
      retryAttempt: attempt,
    }))

    const retry = createSmsRetry(results.failedRecipients, message, idempotencyKey, attempt, deliveryKey, userId)
    if (retry) {
      await step.sleep(`wait-before-retry-${retry.nextAttempt}`, retry.delay)
      await step.sendEvent('retry-failed-sms', {
        name: 'sms.bulk-send',
        data: retry.data,
      })
    }

    return { ...results, failed: results.failedRecipients.length, retriesScheduled: retry !== null }
  }
)
