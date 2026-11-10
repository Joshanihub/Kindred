import Stripe from 'stripe'
import { circuitBreakers } from '@/lib/circuit-breaker'

let stripeInstance: Stripe | null = null

function getStripe(): Stripe {
  if (!stripeInstance) {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) throw new Error('Missing STRIPE_SECRET_KEY')
    stripeInstance = new Stripe(secretKey, {
      apiVersion: '2026-04-22.dahlia',
      maxNetworkRetries: 2,
      timeout: 10_000,
    })
  }
  return stripeInstance
}

export async function safeStripeCreatePaymentIntent(
  options: Stripe.PaymentIntentCreateParams,
  idempotencyKey: string,
): Promise<Stripe.Response<Stripe.PaymentIntent>> {
  return circuitBreakers.stripe.execute(async () => (
    getStripe().paymentIntents.create(options, { idempotencyKey })
  ))
}

export async function safeStripeRetrievePaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.Response<Stripe.PaymentIntent>> {
  return circuitBreakers.stripe.execute(async () => (
    getStripe().paymentIntents.retrieve(paymentIntentId)
  ))
}
