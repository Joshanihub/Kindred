import type Stripe from 'stripe'
import { withUserContext } from '@/lib/neon'

export type StripeWebhookOutcome = 'processed' | 'duplicate' | 'retry'

export async function processStripeWebhook(
  event: Stripe.Event,
): Promise<StripeWebhookOutcome> {
  return withUserContext(null, async (client) => {
    const result = await client.query<{ outcome: string }>(
      'SELECT public.process_stripe_webhook($1, $2, $3::jsonb) AS outcome',
      [event.id, event.type, JSON.stringify(event)],
    )
    const outcome = result.rows[0]?.outcome

    if (outcome === 'processed' || outcome === 'duplicate' || outcome === 'retry') {
      return outcome
    }

    throw new Error('Neon returned an invalid Stripe webhook processing result.')
  })
}
