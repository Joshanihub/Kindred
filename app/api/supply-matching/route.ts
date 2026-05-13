import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'requests' // requests or offers

    let query = supabase.from(type === 'requests' ? 'supply_requests' : 'supply_offers')
      .select('*')
      .eq('status', 'open' || 'available')

    const { data, error } = await query

    if (error) throw error

    return NextResponse.json({ 
      [type === 'requests' ? 'requests' : 'offers']: data || [] 
    })
  } catch (error) {
    console.error('Error fetching supplies:', error)
    return NextResponse.json(
      { error: 'Failed to fetch supplies' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      supply_type,
      quantity,
      unit,
      location_name,
      latitude,
      longitude,
      description,
      urgency_level,
      user_id,
      type // 'request' or 'offer'
    } = await request.json()

    const table = type === 'request' ? 'supply_requests' : 'supply_offers'
    const payload = {
      supply_type,
      quantity,
      unit,
      location_name,
      latitude,
      longitude,
      description,
      created_by: user_id,
      ...(type === 'request' && { urgency_level, status: 'open' }),
      ...(!type === 'request' && { status: 'available' })
    }

    const { data, error } = await supabase
      .from(table)
      .insert([payload])
      .select()

    if (error) throw error

    return NextResponse.json({ item: data?.[0] }, { status: 201 })
  } catch (error) {
    console.error('Error creating supply:', error)
    return NextResponse.json(
      { error: 'Failed to create supply listing' },
      { status: 500 }
    )
  }
}

// Match supplies endpoint
export async function PUT(request: NextRequest) {
  try {
    const { request_id, offer_id, quantity_matched, user_id } = await request.json()

    const { data, error } = await supabase
      .from('supply_matches')
      .insert([{
        request_id,
        offer_id,
        quantity_matched,
        status: 'pending',
        matched_by: user_id
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ match: data?.[0] })
  } catch (error) {
    console.error('Error matching supplies:', error)
    return NextResponse.json(
      { error: 'Failed to match supplies' },
      { status: 500 }
    )
  }
}
