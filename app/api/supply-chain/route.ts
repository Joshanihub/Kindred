import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const donation_id = searchParams.get('donation_id')

    const { data, error } = await supabase
      .from('supply_chain_transactions')
      .select('*')
      .eq('donation_id', donation_id)
      .order('timestamp', { ascending: false })

    if (error) throw error

    return NextResponse.json({ transactions: data || [] })
  } catch (error) {
    console.error('Error fetching supply chain:', error)
    return NextResponse.json(
      { error: 'Failed to fetch supply chain' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const {
      donation_id,
      from_entity,
      from_user_id,
      to_entity,
      to_user_id,
      to_location,
      supply_type,
      quantity,
      verification_photo_url
    } = await request.json()

    const { data, error } = await supabase
      .from('supply_chain_transactions')
      .insert([{
        donation_id,
        from_entity,
        from_user_id,
        to_entity,
        to_user_id,
        to_location,
        supply_type,
        quantity,
        verification_photo_url,
        gps_verification: {
          timestamp: new Date()
        }
      }])
      .select()

    if (error) throw error

    return NextResponse.json({ transaction: data?.[0] }, { status: 201 })
  } catch (error) {
    console.error('Error in supply chain:', error)
    return NextResponse.json(
      { error: 'Failed to process supply chain' },
      { status: 500 }
    )
  }
}
