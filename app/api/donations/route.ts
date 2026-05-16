import { NextRequest, NextResponse } from 'next/server'
import { getServerSupabase, supabase } from '@/lib/supabase'
import { parseJson, rateLimit, requireUser } from '@/lib/api-security'
<<<<<<< HEAD
=======
import { errorLogger } from '@/lib/error-logger'
>>>>>>> agents/industrial-felidae
import Stripe from 'stripe'
import { z } from 'zod'

const createDonationSchema = z.object({
  campaignId: z.string().uuid(),
  amount: z.coerce.number().min(1).max(100_000),
  anonymous: z.boolean().optional().default(false),
  message: z.string().trim().max(500).optional().nullable(),
  donorEmail: z.string().email().optional().nullable(),
})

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
  try {
    const limited = await rateLimit(request, 'donations:post', 10)
    if (limited) return limited

    const parsed = await parseJson(request, createDonationSchema)
    if (parsed.error || !parsed.data) return parsed.error

    const { campaignId, amount, anonymous, message, donorEmail } = parsed.data

    const supabaseAdmin = getServerSupabase()

    // Verify campaign exists
    const { data: campaign } = await supabaseAdmin
      .from('campaigns')
      .select('*')
      .eq('id', campaignId)
      .single()

    if (!campaign) {
      return NextResponse.json(
        { error: 'Campaign not found' },
        { status: 404 }
      )
    }

    const stripe = getStripe()

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: 'usd',
      receipt_email: donorEmail || undefined,
      metadata: {
        campaignId,
      },
      automatic_payment_methods: {
        enabled: true,
      },
      expand: ['latest_charge'],
    }, {
      idempotencyKey: `donation:${campaignId}:${amount}:${donorEmail || 'anonymous'}:${Date.now()}`,
    })

    // Create donation record in database
    const { data: donation, error } = await supabaseAdmin
      .from('donations')
      .insert({
        user_id: null,
        campaign_id: campaignId,
        amount: Math.round(amount * 100),
        currency: 'USD',
        stripe_payment_intent_id: paymentIntent.id,
        status: 'pending',
        anonymous: anonymous || false,
        message: message || null,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: 'Failed to create donation' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      donationId: donation.id,
      clientSecret: paymentIntent.client_secret,
      amount: paymentIntent.amount / 100,
      status: paymentIntent.status,
    })
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'donations', method: 'POST' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId')
    const campaignId = request.nextUrl.searchParams.get('campaignId')

    if (userId) {
      const auth = await requireUser(request, getServerSupabase())
      if (auth.error || !auth.user) return auth.error

      if (auth.user.id !== userId && auth.user.role !== 'admin') {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
      }
    }

    let query = supabase
      .from('donations')
      .select('id,user_id,campaign_id,amount,currency,status,anonymous,message,stripe_receipt_url,failure_code,failure_message,refunded_amount,refund_reason,created_at,updated_at')

    if (userId) {
      query = query.eq('user_id', userId)
    }

    if (campaignId) {
      query = query.eq('campaign_id', campaignId)
    }

    const { data: donations } = await query.order('created_at', { ascending: false })

    return NextResponse.json(donations || [])
  } catch (error) {
    errorLogger.logServerError(error, { endpoint: 'donations', method: 'GET' })
    return NextResponse.json(
      { error: errorLogger.getClientErrorMessage(error, 500) },
      { status: 500 }
    )
  }
}
