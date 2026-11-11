import { inngest } from '@/inngest/client'
import { safeSendSMS } from '@/lib/external-apis'
import { z } from 'zod'

const bulkSmsEventSchema = z.object({
  recipients: z.array(z.object({ phone: z.string().trim().min(1) })),
  message: z.string().min(1),
})

export const sendBulkSms = inngest.createFunction(
  { id: 'send-bulk-sms', triggers: [{ event: 'sms.bulk-send' }] },
  async ({ event, step }) => {
    const payload = bulkSmsEventSchema.parse(event.data)
    const recipients = payload.recipients
    const message = payload.message

    const results = await step.run('send-all', async () => {
      return await Promise.allSettled(
        recipients.map((recipient) => safeSendSMS({
          phoneNumber: recipient.phone,
          messageText: message,
          messageType: 'ALERT'
        }))
      )
    })

    const successful = results.filter((result) => result.status === 'fulfilled').length
    const failed = results.filter((result) => result.status === 'rejected').length

    // Log results
    console.log(`SMS: ${successful} sent, ${failed} failed`)

    // Retry failed ones
    if (failed > 0) {
      await step.sleep('wait-before-retry', '1m')
      await step.sendEvent('retry-failed-sms', {
        name: 'sms.bulk-send',
        data: {
          recipients: recipients.filter((_, index) => results[index]?.status === 'rejected'),
          message,
        },
      })
    }

    return { successful, failed }
  }
)
