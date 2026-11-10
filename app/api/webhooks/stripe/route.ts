import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { rateLimit } from '@/lib/api-security'
import { processStripeWebhook } from '@/lib/db/stripe-webhook'
import Stripe from 'stripe'

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY

  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured')
  }

  return new Stripe(secretKey, {
    apiVersion: '2026-04-22.dahlia',
  })
}

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature') || ''
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!webhookSecret) {
    return NextResponse.json(
      { error: 'Stripe webhook secret is not configured' },
      { status: 500 }
    )
  }

  let event: Stripe.Event

  try {
    const stripe = getStripe()
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'webhooks/stripe', context: 'Webhook signature verification failed:' })
    return NextResponse.json(
      { error: 'Invalid signature' },
      { status: 400 }
    )
  }

  const limited = await rateLimit(request, 'stripe-webhook', 300, 60_000)
  if (limited) return limited

  try {
    const outcome = await processStripeWebhook(event)

    if (outcome === 'retry') {
      errorLogger.logServerError(new Error('Stripe event has no matching donation yet.'), {
        endpoint: 'webhooks/stripe',
        eventId: event.id,
        eventType: event.type,
      })
      return NextResponse.json({ error: 'Webhook event could not be applied' }, { status: 500 })
    }

    return NextResponse.json({
      received: true,
      ...(outcome === 'duplicate' ? { duplicate: true } : {}),
    })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'webhooks/stripe', context: 'Webhook handler error:' })
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    )
  }
}
