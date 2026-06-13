import { NextRequest, NextResponse } from 'next/server'
import { errorLogger } from '@/lib/error-logger'
import { getAdminClient } from '@/lib/supabase'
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

  const supabaseAdmin = getAdminClient()

  try {
    const { error: eventInsertError } = await supabaseAdmin
      .from('stripe_webhook_events')
      .insert({
        id: event.id,
        event_type: event.type,
        payload: event as any,
      })

    if (eventInsertError) {
      if ('code' in eventInsertError && eventInsertError.code === '23505') {
        return NextResponse.json({ received: true, duplicate: true })
      }

      console.error('Failed to record Stripe webhook event:', eventInsertError)
      return NextResponse.json({ error: 'Webhook event could not be recorded' }, { status: 500 })
    }

    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent
      const charge = paymentIntent.latest_charge && typeof paymentIntent.latest_charge !== 'string'
        ? paymentIntent.latest_charge as Stripe.Charge
        : null

      // Update donation status
      const { error } = await supabaseAdmin
        .from('donations')
        .update({
          status: 'succeeded',
          stripe_charge_id: charge?.id || null,
          stripe_receipt_url: charge?.receipt_url || null,
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_payment_intent_id', paymentIntent.id)

      if (error) {
        errorLogger.logServerError(error, { endpoint: 'webhooks/stripe', context: 'Failed to update donation:' })
      }

      // Update campaign raised amount
      const { data: donation } = await supabaseAdmin
        .from('donations')
        .select('campaign_id, amount')
        .eq('stripe_payment_intent_id', paymentIntent.id)
        .single()

      if (donation) {
        const { error: incrementError } = await supabaseAdmin.rpc('increment_raised_amount', {
          campaign_id: donation.campaign_id,
          amount: donation.amount,
        })

        if (incrementError) {
          console.error('Failed to update campaign raised amount:', incrementError)
        }
      }
    }

    if (event.type === 'payment_intent.payment_failed') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent
      const failure = paymentIntent.last_payment_error

      await supabaseAdmin
        .from('donations')
        .update({
          status: 'failed',
          failure_code: failure?.code || null,
          failure_message: failure?.message || null,
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_payment_intent_id', paymentIntent.id)
    }

    if (event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge

      await supabaseAdmin
        .from('donations')
        .update({
          status: charge.amount_refunded >= charge.amount ? 'refunded' : 'succeeded',
          stripe_charge_id: charge.id,
          stripe_receipt_url: charge.receipt_url,
          refunded_amount: charge.amount_refunded,
          refund_reason: charge.refunds?.data?.[0]?.reason || null,
          updated_at: new Date().toISOString(),
        })
        .eq('stripe_payment_intent_id', String(charge.payment_intent))
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'webhooks/stripe', context: 'Webhook handler error:' })
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    )
  }
}
