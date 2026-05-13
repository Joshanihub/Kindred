import { NextRequest, NextResponse } from 'next/server'
import { getServerSupabase, supabase } from '@/lib/supabase'
import Stripe from 'stripe'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2024-12-27.acacia',
})

export async function POST(request: NextRequest) {
  try {
    const { campaignId, amount, anonymous, message, userId } = await request.json()

    if (!campaignId || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Verify campaign exists
    const { data: campaign } = await supabase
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

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        campaignId,
        userId: userId || 'anonymous',
      },
    })

    // Create donation record in database
    const { data: donation, error } = await supabase
      .from('donations')
      .insert({
        user_id: userId,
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
    })
  } catch (error) {
    console.error('Donation error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId')
    const campaignId = request.nextUrl.searchParams.get('campaignId')

    let query = supabase.from('donations').select('*')

    if (userId) {
      query = query.eq('user_id', userId)
    }

    if (campaignId) {
      query = query.eq('campaign_id', campaignId)
    }

    const { data: donations } = await query.order('created_at', { ascending: false })

    return NextResponse.json(donations || [])
  } catch (error) {
    console.error('Fetch donations error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
