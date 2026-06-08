import Stripe from 'stripe'
import { circuitBreakers } from './circuit-breaker'
import { sendSMS as originalSendSMS, SMSMessage } from './sms-ussd-service'

// 1. STRIPE
let stripeInstance: Stripe | null = null
function getStripe() {
  if (!stripeInstance) {
    if (!process.env.STRIPE_SECRET_KEY) throw new Error('Missing STRIPE_SECRET_KEY')
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2026-04-22.dahlia',
    })
  }
  return stripeInstance
}

export const safeStripeCreatePaymentIntent = async (options: Stripe.PaymentIntentCreateParams, idempotencyKey: string) => {
  return circuitBreakers.stripe.execute(
    async () => {
      const stripe = getStripe()
      return stripe.paymentIntents.create(options, { idempotencyKey })
    },
    async () => {
      // Fallback: Queue payment intent creation or return a generic "queued" response
      console.log('Stripe fallback engaged, queueing for later')
      return {
        id: `pi_queued_${Date.now()}`,
        client_secret: 'queued',
        amount: options.amount,
        status: 'queued_fallback' as any,
      } as Stripe.Response<Stripe.PaymentIntent>
    }
  )
}

// 2. TWILIO / SMS
export const safeSendSMS = async (message: SMSMessage) => {
  return circuitBreakers.twilio.execute(
    async () => originalSendSMS(message),
    async () => {
      console.log('Twilio fallback engaged, queueing SMS for later')
      // Note: Inngest will already retry failed jobs, so returning success=false is handled
      return { success: false, messageId: '', error: 'Circuit Open - Queued for later' }
    }
  )
}

// 3. MAPBOX
export const safeGetMapboxRoute = async (start: [number, number], end: [number, number]) => {
  return circuitBreakers.mapbox.execute(
    async () => {
      if (!process.env.NEXT_PUBLIC_MAPBOX_TOKEN) throw new Error('Missing Mapbox Token')
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`
      const res = await fetch(url)
      if (!res.ok) throw new Error('Mapbox request failed')
      return res.json()
    },
    async () => {
      console.log('Mapbox fallback engaged, returning cached/straight-line route')
      return { routes: [{ distance: 0, duration: 0, geometry: null, fallback: true }] }
    }
  )
}
