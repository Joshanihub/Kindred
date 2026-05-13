import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const country = searchParams.get('country')
    const service = searchParams.get('service')

    let query = supabase
      .from('organizations')
      .select('*, services:org_services(*), reviews:org_reviews(rating)')

    if (country) {
      query = query.eq('country', country)
    }

    const { data, error } = await query.order('rating', { ascending: false })

    if (error) throw error

    // Filter by service if specified
    let results = data || []
    if (service) {
      results = results.filter((org: any) =>
        org.services?.some((s: any) => s.service_category === service)
      )
    }

    return NextResponse.json({ organizations: results })
  } catch (error) {
    console.error('Error fetching organizations:', error)
    return NextResponse.json(
      { error: 'Failed to fetch organizations' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      action, // register_org or review_org
      org_name,
      org_type,
      mission,
      country,
      city,
      latitude,
      longitude,
      phone,
      email,
      website,
      org_id,
      reviewer_id,
      rating,
      review_text,
      service_received
    } = await request.json()

    if (action === 'register_org') {
      const { data, error } = await supabase
        .from('organizations')
        .insert([{
          org_name,
          org_type,
          mission,
          country,
          city,
          latitude,
          longitude,
          phone,
          email,
          website,
          verified: false
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ organization: data?.[0] }, { status: 201 })
    }

    if (action === 'review_org') {
      const { data, error } = await supabase
        .from('org_reviews')
        .insert([{
          org_id,
          reviewer_id,
          rating,
          review_text,
          service_received
        }])
        .select()

      if (error) throw error
      return NextResponse.json({ review: data?.[0] }, { status: 201 })
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  } catch (error) {
    console.error('Error in organizations:', error)
    return NextResponse.json(
      { error: 'Failed to process organization request' },
      { status: 500 }
    )
  }
}
