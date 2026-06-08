import { inngest } from '@/inngest/client'
import { safeSendSMS } from '@/lib/external-apis'

export const sendBulkSms = inngest.createFunction(
  { id: 'send-bulk-sms', triggers: [{ event: 'sms.bulk-send' }] },
  async ({ event, step }: { event: any; step: any }) => {
    const recipients = event.data.recipients || []
    const message = event.data.message

    const results = await step.run('send-all', async () => {
      return await Promise.allSettled(
        recipients.map((r: any) => safeSendSMS({
          phoneNumber: r.phone,
          messageText: message,
          messageType: 'ALERT'
        }))
      )
    })

    const successful = results.filter((r: any) => r.status === 'fulfilled').length
    const failed = results.filter((r: any) => r.status === 'rejected').length

    // Log results
    console.log(`SMS: ${successful} sent, ${failed} failed`)

    // Retry failed ones
    if (failed > 0) {
      await step.sleep('wait-before-retry', '1m')
      await step.sendEvent('retry-failed-sms', {
        name: 'sms.bulk-send',
        data: {
          recipients: recipients.filter((_: any, i: number) => results[i].status === 'rejected'),
          message,
        },
      })
    }

    return { successful, failed }
  }
)
